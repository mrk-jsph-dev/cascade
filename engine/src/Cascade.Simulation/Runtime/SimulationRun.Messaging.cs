using Cascade.Model;
using Cascade.Simulation.Kernel;

namespace Cascade.Simulation.Runtime;

// Brokers, consumers and transactional outboxes.
//
// A publish succeeds when the broker accepts the message: it is stored in every subscription of the
// channel (a full subscription rejects it or drops its oldest message, per the channel's overflow
// policy) and becomes visible to consumers after the broker's sampled delivery latency. Consumers
// pull: a message is dispatched only to a consumer replica with an idle worker (prefetch equals
// concurrency). A handled message is acknowledged; a failed one is redelivered until the channel's
// maximum deliveries, then dead-lettered (or dropped without a dead-letter queue). Delivery is
// at-least-once, so redeliveries of messages whose handler already committed its write are
// duplicates: an inbox acknowledges them unprocessed, otherwise they are processed again.
public sealed partial class SimulationRun
{
    private void BrokerReceive(long now, NodeState broker, Call call, int token)
    {
        broker.Metrics.Arrive();
        if (!broker.Up)
        {
            broker.Metrics.Fail();
            Respond(now, call, token, FailureReason.Unavailable);
            return;
        }

        ChannelState channel = broker.Channels[_edges[call.Edge].Channel];
        bool anyAccepts = channel.Subscriptions.Count == 0;
        foreach (Subscription subscription in channel.Subscriptions)
        {
            anyAccepts |= subscription.Held < channel.Model.Capacity
                || (channel.Model.Overflow == ChannelOverflow.DropOldest && subscription.Ready.Count > 0);
        }

        if (!anyAccepts)
        {
            Reject(now, broker, call, token, FailureReason.ChannelFull);
            return;
        }

        _published++;
        Emit(now, EventKind.Published, call.Caller, call.Edge, call.Correlation, call.MessageId, channel.Index);
        bool rejected = false;
        foreach (Subscription subscription in channel.Subscriptions)
        {
            if (subscription.Held >= channel.Model.Capacity)
            {
                if (channel.Model.Overflow == ChannelOverflow.DropOldest && subscription.Ready.TryDequeue(out Delivery? oldest))
                {
                    subscription.Held--;
                    broker.Metrics.Queue.Add(now, -1);
                    _dropped++;
                    Emit(now, EventKind.Dropped, broker.Index, subscription.LabelEdge, oldest.Correlation, (int)FailureReason.Overflow, oldest.MessageId);
                }
                else
                {
                    rejected = true;
                    Emit(now, EventKind.Rejected, broker.Index, subscription.LabelEdge, call.Correlation, (int)FailureReason.ChannelFull);
                    continue;
                }
            }

            var delivery = new Delivery { MessageId = call.MessageId, Correlation = call.Correlation, Subscription = subscription };
            subscription.Held++;
            Emit(now, EventKind.Enqueued, broker.Index, subscription.LabelEdge, call.Correlation, call.MessageId, subscription.Held);
            long latency = broker.Latency.Sample(broker.Random) + broker.BrokerDelayMicros + broker.AddedLatencyMicros;
            Schedule(now + latency, new PendingEvent(PendingKind.MessageVisible, 0, 0, delivery));
        }

        // As with a broker that confirms publishes, a message refused by any subscription is
        // reported to the publisher as a failure, even though other subscriptions kept it.
        Respond(now, call, token, rejected ? FailureReason.ChannelFull : FailureReason.None);
    }

    private void OnMessageVisible(long now, Delivery delivery)
    {
        Subscription subscription = delivery.Subscription;
        subscription.Ready.Enqueue(delivery);
        subscription.Broker.Metrics.Queue.Add(now, 1);
        TryDispatch(now, subscription);
    }

    private void TryDispatch(long now, Subscription subscription)
    {
        NodeState broker = subscription.Broker;
        if (!broker.Up)
        {
            return;
        }

        while (subscription.Ready.Count > 0 && TryReserveConsumer(now, subscription, out ConsumerBinding? consumer, out int replica))
        {
            Delivery delivery = subscription.Ready.Dequeue();
            subscription.Held--;
            broker.Metrics.Queue.Add(now, -1);
            delivery.Consumer = consumer;
            delivery.Replica = replica;
            delivery.ConsumerEpoch = consumer.Node.Epoch;
            EdgeState edge = _edges[consumer.Edge];
            edge.Metrics.Send();
            _delivered++;
            Schedule(now + edge.SampleDelay(), new PendingEvent(PendingKind.DeliveryArrive, 0, 0, delivery));
        }
    }

    // Competing consumers are tried in round-robin order, and within a consumer its replicas, so
    // load spreads evenly. Reserving counts the worker as busy until the message is handled.
    private bool TryReserveConsumer(long now, Subscription subscription, out ConsumerBinding consumer, out int replica)
    {
        int count = subscription.Consumers.Count;
        for (int i = 0; i < count; i++)
        {
            int index = (subscription.NextConsumer + i) % count;
            ConsumerBinding candidate = subscription.Consumers[index];
            NodeState node = candidate.Node;
            if (!node.Up || _edges[candidate.Edge].PartitionCount > 0 || node.Replicas.Length == 0)
            {
                continue;
            }

            for (int j = 0; j < node.Replicas.Length; j++)
            {
                int r = (node.NextReplica + j) % node.Replicas.Length;
                if (node.Replicas[r].Busy < node.Concurrency)
                {
                    node.Replicas[r].Busy++;
                    node.Metrics.Busy.Add(now, 1);
                    node.NextReplica = (r + 1) % node.Replicas.Length;
                    subscription.NextConsumer = (index + 1) % count;
                    consumer = candidate;
                    replica = r;
                    return true;
                }
            }
        }

        consumer = null!;
        replica = -1;
        return false;
    }

    private void OnDeliveryArrive(long now, Delivery delivery)
    {
        ConsumerBinding consumer = delivery.Consumer!;
        NodeState node = consumer.Node;
        if (delivery.ConsumerEpoch != node.Epoch)
        {
            // The consumer crashed after the message was dispatched; the broker takes it back.
            Requeue(now, delivery);
            return;
        }

        node.Metrics.Arrive();
        Emit(now, EventKind.Consumed, node.Index, consumer.Edge, delivery.Correlation, delivery.MessageId, delivery.Attempt);
        if (consumer.Processed.Contains(delivery.MessageId))
        {
            if (consumer.Inbox)
            {
                _duplicatesSkipped++;
                Emit(now, EventKind.DuplicateSkipped, node.Index, consumer.Edge, delivery.Correlation, delivery.MessageId, delivery.Attempt);
                Ack(now, delivery);
                ReleaseWorker(now, node, delivery.Replica);
                return;
            }

            _duplicatesProcessed++;
            Emit(now, EventKind.DuplicateProcessed, node.Index, consumer.Edge, delivery.Correlation, delivery.MessageId, delivery.Attempt);
        }

        if (consumer.Operation is null)
        {
            // No handler for this connection: the message is acknowledged without work.
            Ack(now, delivery);
            ReleaseWorker(now, node, delivery.Replica);
            return;
        }

        StartInvocation(now, new Invocation
        {
            Node = node,
            Operation = consumer.Operation,
            Correlation = delivery.Correlation,
            ReceivedAt = now,
            Message = delivery,
            Replica = delivery.Replica,
        });
    }

    private void Ack(long now, Delivery delivery)
    {
        ConsumerBinding consumer = delivery.Consumer!;
        consumer.Processed.Add(delivery.MessageId);
        _acked++;
        NodeMetrics broker = delivery.Subscription.Broker.Metrics;
        broker.Completions++;
        broker.TotalCompletions++;
        Emit(now, EventKind.Acked, consumer.Node.Index, consumer.Edge, delivery.Correlation, delivery.MessageId, delivery.Attempt);
    }

    private void Nack(long now, Delivery delivery, FailureReason reason)
    {
        ConsumerBinding consumer = delivery.Consumer!;
        Subscription subscription = delivery.Subscription;
        NodeState broker = subscription.Broker;
        Channel channel = subscription.Channel.Model;
        _nacked++;
        Emit(now, EventKind.Nacked, consumer.Node.Index, consumer.Edge, delivery.Correlation, delivery.MessageId, (int)reason);
        if (delivery.Attempt < channel.MaxDeliveries)
        {
            delivery.Attempt++;
            Requeue(now, delivery);
            return;
        }

        broker.Metrics.Fail();
        if (channel.DeadLetter)
        {
            _deadLettered++;
            Emit(now, EventKind.DeadLettered, broker.Index, consumer.Edge, delivery.Correlation, delivery.MessageId, delivery.Attempt);
        }
        else
        {
            _dropped++;
            Emit(now, EventKind.Dropped, broker.Index, consumer.Edge, delivery.Correlation, (int)FailureReason.MaxDeliveries, delivery.MessageId);
        }
    }

    // Returned messages go to the back of the queue and are visible immediately.
    private void Requeue(long now, Delivery delivery)
    {
        Subscription subscription = delivery.Subscription;
        delivery.Consumer = null;
        delivery.Replica = -1;
        subscription.Held++;
        subscription.Ready.Enqueue(delivery);
        subscription.Broker.Metrics.Queue.Add(now, 1);
        TryDispatch(now, subscription);
    }

    private void PullMessages(long now, NodeState node)
    {
        int count = node.Bindings.Count;
        if (count == 0)
        {
            return;
        }

        // Rotating the starting subscription keeps one busy channel from starving the others.
        int start = node.NextSubscription;
        node.NextSubscription = (start + 1) % count;
        for (int i = 0; i < count; i++)
        {
            TryDispatch(now, node.Bindings[(start + i) % count].Subscription);
        }
    }

    // Transactional outbox: the message is written in the same transaction as the operation's
    // database changes, so storing it cannot fail separately. A dispatcher polls the outbox and
    // publishes stored messages; a failed publish leaves the message for the next poll, so a broker
    // outage delays delivery but loses nothing. A publish whose confirmation is lost is repeated
    // with the same message id, which consumers see as a duplicate.

    private void StoreInOutbox(long now, Invocation invocation, StepPlan step)
    {
        NodeState node = invocation.Node;
        int messageId = _nextMessage++;
        node.Outbox.Enqueue(new OutboxEntry(node, messageId, invocation.Correlation, step.Edge, now));
        _outboxStored++;
        Emit(now, EventKind.OutboxStored, node.Index, step.Edge, invocation.Correlation, messageId);
        EnsureOutboxPoll(now, node);
    }

    private void EnsureOutboxPoll(long now, NodeState node)
    {
        if (node.OutboxPollScheduled || node.Outbox.Count == 0)
        {
            return;
        }

        node.OutboxPollScheduled = true;
        long next = ((now / OutboxPollMicros) + 1) * OutboxPollMicros;
        Schedule(next, new PendingEvent(PendingKind.OutboxPoll, node.Index, 0, null));
    }

    private void OnOutboxPoll(long now, NodeState node)
    {
        node.OutboxPollScheduled = false;
        if (!node.Up)
        {
            return;
        }

        while (node.Outbox.Count > 0 && node.OutboxInFlight < OutboxBatchSize)
        {
            OutboxEntry entry = node.Outbox.Dequeue();
            node.OutboxInFlight++;
            StartAttempt(now, new Call
            {
                Kind = CallKind.Publish,
                Edge = entry.Edge,
                Owner = entry,
                Caller = node.Index,
                Correlation = entry.Correlation,
                TimeoutMicros = (node.Resilience?.TimeoutMs ?? DefaultClientTimeoutMs) * 1000L,
                MessageId = entry.MessageId,
            });
        }

        EnsureOutboxPoll(now, node);
    }

    private void OnOutboxPublished(long now, OutboxEntry entry, FailureReason reason)
    {
        NodeState node = entry.Node;
        node.OutboxInFlight--;
        if (reason != FailureReason.None)
        {
            node.Outbox.Enqueue(entry);
        }

        if (node.Up)
        {
            EnsureOutboxPoll(now, node);
        }
    }
}

using System.Buffers.Binary;
using Cascade.Simulation.Kernel;
using Cascade.Simulation.Runtime;

namespace Cascade.Simulation.Tests;

/// <summary>A finished run with every event and metric row it produced, decoded for assertions.</summary>
internal sealed class RunRecorder
{
    private RunRecorder(SimulationRun run, List<SimEventRecord> events, List<int[]> nodeRows, List<int[]> edgeRows)
    {
        Run = run;
        Events = events;
        NodeRows = nodeRows;
        EdgeRows = edgeRows;
        Summary = run.BuildSummary();
    }

    public SimulationRun Run { get; }

    public SimulationSummary Summary { get; }

    public List<SimEventRecord> Events { get; }

    public List<int[]> NodeRows { get; }

    public List<int[]> EdgeRows { get; }

    /// <summary>Runs to the end, draining after every slice as the browser host does.</summary>
    public static RunRecorder Run_(CascadeDocument document, int sliceSize = 5_000, SimulationOptions? options = null, string? scenarioId = null)
    {
        var run = new SimulationRun(document, scenarioId, options);
        var events = new List<SimEventRecord>();
        var nodeRows = new List<int[]>();
        var edgeRows = new List<int[]>();
        RunStatus status;
        do
        {
            status = run.RunSlice(sliceSize);
            Drain(run, events, nodeRows, edgeRows);
        }
        while (status == RunStatus.Running);

        return new RunRecorder(run, events, nodeRows, edgeRows);
    }

    public IEnumerable<SimEventRecord> Of(EventKind kind) => Events.Where(e => e.Kind == kind);

    public int Count(EventKind kind) => Events.Count(e => e.Kind == kind);

    private static void Drain(SimulationRun run, List<SimEventRecord> events, List<int[]> nodeRows, List<int[]> edgeRows)
    {
        byte[] bytes = run.Log.DrainBatch();
        for (int offset = 0; offset < bytes.Length; offset += EventLog.RecordSize)
        {
            ReadOnlySpan<byte> row = bytes.AsSpan(offset, EventLog.RecordSize);
            events.Add(new SimEventRecord(
                BinaryPrimitives.ReadInt64LittleEndian(row),
                (EventKind)row[8],
                BinaryPrimitives.ReadInt32LittleEndian(row[9..]),
                BinaryPrimitives.ReadInt32LittleEndian(row[13..]),
                BinaryPrimitives.ReadInt32LittleEndian(row[17..]),
                BinaryPrimitives.ReadInt32LittleEndian(row[21..]),
                BinaryPrimitives.ReadInt32LittleEndian(row[25..])));
        }

        Rows(run.Metrics.DrainNodeRows(), MetricsRecorder.NodeRowFields, nodeRows);
        Rows(run.Metrics.DrainEdgeRows(), MetricsRecorder.EdgeRowFields, edgeRows);
    }

    private static void Rows(byte[] bytes, int fields, List<int[]> into)
    {
        for (int offset = 0; offset < bytes.Length; offset += fields * 4)
        {
            int[] row = new int[fields];
            for (int f = 0; f < fields; f++)
            {
                row[f] = BinaryPrimitives.ReadInt32LittleEndian(bytes.AsSpan(offset + (f * 4)));
            }

            into.Add(row);
        }
    }
}

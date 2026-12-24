<template>
  <DocsArticle path="/docs/pattern-support-assistant">
    <p>
      An agent answers customers from your help articles. It can also open a support
      ticket, once the customer confirms. The template describes this design for
      the plan package. Cascade does not simulate it and has no figures for its latency, cost or
      answer quality. Every pattern and decision in it is a proposal for you to review.
    </p>

    <h2>Follow a question</h2>
    <ol>
      <li>Help Center sends the customer's message to Support Agent.</li>
      <li>The agent searches Article Index and sends the conversation and the articles found to Model Provider.</li>
      <li>Conversation Store keeps messages and tool calls, so a conversation can resume.</li>
      <li>If the customer confirms a ticket, the agent asks Ticket Tools, which opens it in Ticketing System.</li>
    </ol>
    <p>
      Separately, Article Indexer reads new and changed articles, splits them into parts, gets an
      embedding for each part and stores them in the index.
    </p>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>An agent, not a fixed pipeline.</strong> Microsoft's guide suggests considering an
        agent when retrieval is combined with actions. For a single search and an answer, it describes
        a fixed sequence
        (<a
          href="https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/rag/rag-solution-design-and-evaluation-guide"
          rel="noopener"
        >RAG solution design guide</a>).
      </li>
      <li>
        <strong>The customer confirms first.</strong> OWASP advises human approval for high-impact
        actions, and only the tools and permissions an agent needs
        (<a
          href="https://genai.owasp.org/llmrisk/llm062025-excessive-agency/"
          rel="noopener"
        >LLM06: Excessive Agency</a>).
      </li>
      <li>
        <strong>Permission is checked outside the model.</strong> The same page advises authorization
        in the systems that carry out the action, not in the model. That is why Ticket Tools checks
        whether the customer may open the ticket.
      </li>
      <li>
        <strong>Articles and messages are content, not instructions.</strong> Text from outside can
        carry hidden instructions. Keeping it apart limits their influence but does not remove the risk
        (<a
          href="https://genai.owasp.org/llmrisk/llm01-prompt-injection/"
          rel="noopener"
        >LLM01: Prompt Injection</a>).
      </li>
      <li>
        <strong>Conversations are stored.</strong> Microsoft's baseline chat architecture keeps
        messages and tool calls so people can resume a conversation
        (<a
          href="https://learn.microsoft.com/en-us/azure/architecture/ai-ml/architecture/baseline-microsoft-foundry-chat"
          rel="noopener"
        >baseline chat architecture</a>).
      </li>
    </ul>

    <h2>What to decide</h2>
    <ul>
      <li>How you check answers before a release. The template leaves this open.</li>
      <li>How customers are identified before a ticket is opened for them. This is open too.</li>
      <li>Which model, index and agent framework you use. The template names no products.</li>
      <li>How long conversations are kept, and who may read them.</li>
    </ul>
  </DocsArticle>
</template>

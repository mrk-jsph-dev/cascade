<template>
  <DocsArticle path="/docs/pattern-document-extraction">
    <p>
      People upload documents, a model extracts the fields you expect, and people correct the results.
      Every document takes the same steps, so there is no agent. The template describes this design for
      the plan package. Cascade does not simulate it and has no figures for its latency, cost or
      accuracy. Every pattern and decision in it is a proposal for you to review.
    </p>

    <h2>Follow a document</h2>
    <ol>
      <li>Document Portal sends the upload to Documents API, which stores the file in Uploaded Documents.</li>
      <li>Extractor reads each new document and asks Model Provider for the expected fields.</li>
      <li>Extractor checks the answer against those fields and saves it in Extracted Data as not yet reviewed.</li>
      <li>A person compares the result with the document in the portal and saves corrections.</li>
    </ol>

    <h2>Why it is built this way</h2>
    <ul>
      <li>
        <strong>Upload, extract, review, store.</strong> The flow follows a Microsoft example, which
        also has a queue, a document-reading service and reporting. The template leaves those out
        (<a
          href="https://learn.microsoft.com/en-us/azure/architecture/ai-ml/idea/multi-modal-content-processing"
          rel="noopener"
        >multimodal content processing</a>).
      </li>
      <li>
        <strong>Fixed steps, not an agent.</strong> Anthropic recommends the simplest solution that
        works, and describes workflows as following predefined paths
        (<a
          href="https://www.anthropic.com/engineering/building-effective-agents"
          rel="noopener"
        >Building effective agents</a>).
      </li>
      <li>
        <strong>Model output is checked before it is saved.</strong> OWASP advises validating a model's
        responses before other systems use them
        (<a
          href="https://genai.owasp.org/llm2026/llm102026-improper-output-handling/"
          rel="noopener"
        >LLM10:2026 Improper Output Handling</a>). The check covers the form of the fields, not whether the
        values are right, so people still review them.
      </li>
      <li>
        <strong>Document text is content, not instructions.</strong> A document can carry hidden
        instructions for the model
        (<a
          href="https://genai.owasp.org/llm2026/llm012026-prompt-injection/"
          rel="noopener"
        >LLM01:2026 Prompt Injection</a>).
      </li>
    </ul>

    <h2>What to decide</h2>
    <ul>
      <li>Whether a document-reading service extracts the text first, or the model reads the files directly. The template leaves this open.</li>
      <li>Who may see the documents, and how long they are kept. This is open too.</li>
      <li>Which results need a person's review. The Microsoft example flags those with low confidence.</li>
      <li>What happens to a document whose fields cannot be extracted.</li>
    </ul>
  </DocsArticle>
</template>

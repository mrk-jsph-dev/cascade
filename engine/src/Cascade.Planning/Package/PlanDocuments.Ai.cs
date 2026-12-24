using M = Cascade.Planning.Package.MarkdownText;

namespace Cascade.Planning.Package;

/// <summary>
/// The section of the technical design that covers AI components: what they are, and the questions
/// such a system leaves to the user. The questions are fixed text. They are never written as
/// requirements, and no answer, target or figure is suggested.
/// </summary>
internal sealed partial class PlanDocuments
{
    /// <summary>Whether a component is part of an AI system: a model provider or gateway, a vector index, an agent or a tool server.</summary>
    public static bool IsAi(Node node) => node is ModelProviderNode or ModelGatewayNode or VectorIndexNode or AgentNode or ToolServerNode;

    private void WriteAiComponents(M md)
    {
        Node[] parts = [.. document.Nodes.Where(IsAi)];
        if (parts.Length == 0)
        {
            return;
        }

        md.Heading(2, "AI components")
            .Line("| Ref | Name | Kind | Technology |").Line("|---|---|---|---|");
        foreach (Node node in parts)
        {
            int number = IndexOf(document.Nodes, n => n.Id == node.Id) + 1;
            md.Line(FormattableString.Invariant($"| C{number} | {M.Text(node.Name)} | {KindCell(node)} | {AiTechnology(node)} |"));
        }

        md.Line().Paragraph("This plan has no figures for their speed, cost or answer quality.")
            .Heading(3, "Questions to settle")
            .Paragraph("Where a requirement, pattern or decision in this plan already answers a question, use that answer. Otherwise ask; do not assume one.");
        bool agents = parts.Any(n => n is AgentNode);
        bool tools = parts.Any(n => n is ToolServerNode);
        bool index = parts.Any(n => n is VectorIndexNode);
        md.Bullet("Which data may be sent to a model, and where may it be processed and kept?")
            .Bullet("Which text that reaches a model comes from outside the system, and how is it kept from acting as instructions?");
        if (index)
        {
            md.Bullet("Who may see the content the vector index returns, and how does it follow changes to and deletion of the original content?");
        }

        if (agents || tools)
        {
            md.Bullet("Which tools, data and permissions does each task need, and which must stay out of reach?")
                .Bullet("Which actions need a person's approval first, and who gives it?");
        }

        md.Bullet("How are answers checked before a change to a model, prompt or tool is released?")
            .Bullet("What should happen when a model is unavailable, slow or wrong?")
            .Bullet("What spending limit applies, and what happens when it is reached?")
            .Line()
            .Paragraph("Background to read, not requirements of this design:")
            .Bullet($"OWASP GenAI Security Project, Top 10 for LLM applications: {M.Text("https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/")}");
        if (agents || tools)
        {
            md.Bullet($"OWASP GenAI Security Project, Top 10 for agentic applications: {M.Text("https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/")}");
        }

        if (tools)
        {
            md.Bullet($"Model Context Protocol specification, security and trust: {M.Text("https://modelcontextprotocol.io/specification/2026-07-28")}");
        }

        md.Line();
    }

    // The choice recorded for the component, with how settled it is, or that none is recorded.
    private string AiTechnology(Node node)
    {
        string[] choices =
        [
            .. _design.Technologies
                .Where(t => t.Scope.Level == ScopeLevel.Component && t.Scope.TargetId == node.Id)
                .Select(t => string.IsNullOrWhiteSpace(t.Choice) ? DecisionText.Status(t.Decision, chosen: false) : $"{ChoiceText(t)} ({DecisionText.Status(t.Decision)})"),
        ];
        return choices.Length == 0 ? "Not decided yet" : string.Join("; ", choices);
    }
}

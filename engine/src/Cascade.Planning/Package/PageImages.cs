using System.Globalization;
using Cascade.Packaging;

namespace Cascade.Planning.Package;

/// <summary>
/// Images of a document's pages, drawn by the same renderer as the plan package's diagrams: one
/// page as an SVG, or every page as SVGs in a deterministic ZIP archive. Unlike the package, any
/// page can be drawn, including planning pages, and each image shows only what its page shows.
/// </summary>
public static class PageImages
{
    /// <summary>Draws one page as a static SVG.</summary>
    /// <param name="document">The document.</param>
    /// <param name="pageId">The id of the page to draw.</param>
    /// <returns>The SVG text.</returns>
    /// <exception cref="ArgumentException">The document has no page with that id.</exception>
    public static string Svg(CascadeDocument document, string pageId)
    {
        ArgumentNullException.ThrowIfNull(document);
        Page page = document.Pages.FirstOrDefault(p => p.Id == pageId)
            ?? throw new ArgumentException($"The document has no page with id '{pageId}'.", nameof(pageId));
        return ArchitectureSvg.Render(document, page, includeUnplaced: false);
    }

    /// <summary>
    /// Every page as an SVG in one archive, under a folder named after the document. Files are
    /// numbered in page order, so pages with the same name stay distinct: <c>01-overview.svg</c>.
    /// </summary>
    /// <param name="document">The document.</param>
    /// <returns>The archive bytes.</returns>
    public static byte[] Archive(CascadeDocument document)
    {
        ArgumentNullException.ThrowIfNull(document);
        string root = $"{Names.SlugFromText(document.Name, "architecture")}-pages";
        IEnumerable<ArchiveEntry> files = document.Pages.Select((page, index) => new ArchiveEntry(
            $"{root}/{(index + 1).ToString("00", CultureInfo.InvariantCulture)}-{Names.SlugFromText(page.Name, "page")}.svg",
            ArchitectureSvg.Render(document, page, includeUnplaced: false)));
        return DeterministicZip.Create(files);
    }
}

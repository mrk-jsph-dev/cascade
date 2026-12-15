using Cascade.Catalog.Data;
using Cascade.Model;

namespace Cascade.Catalog.Resolution;

/// <summary>Rewrites a document's implementation settings to a tested profile.</summary>
public static class ProfileApplication
{
    /// <summary>
    /// Returns a copy whose global options are the profile's and whose overrides choose no options
    /// (package pins are kept), so every component resolves to the profile.
    /// </summary>
    /// <exception cref="KeyNotFoundException">The catalog has no such profile.</exception>
    public static CascadeDocument Apply(CascadeDocument document, DependencyCatalog catalog, string profileId)
    {
        ArgumentNullException.ThrowIfNull(document);
        ArgumentNullException.ThrowIfNull(catalog);
        TestedProfile profile = catalog.Profiles.FirstOrDefault(p => p.Id == profileId)
            ?? throw new KeyNotFoundException($"The catalog has no profile '{profileId}'.");
        ImplementationSettings implementation = document.Implementation;
        return document with
        {
            Implementation = implementation with
            {
                Global = implementation.Global with { Options = profile.Options },
                Overrides = [.. implementation.Overrides.Select(o => o with { Options = [] })],
            },
        };
    }
}

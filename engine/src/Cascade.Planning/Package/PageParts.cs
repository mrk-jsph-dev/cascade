namespace Cascade.Planning.Package;

/// <summary>The kinds of parts a page can hold beside its drawings.</summary>
[Flags]
internal enum PageParts
{
    /// <summary>Only drawings, or nothing.</summary>
    None = 0,

    /// <summary>Components of the architecture.</summary>
    Components = 1,

    /// <summary>Cloud services.</summary>
    Services = 2,

    /// <summary>Pipeline stages.</summary>
    Stages = 4,
}

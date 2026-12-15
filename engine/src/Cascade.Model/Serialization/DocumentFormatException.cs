namespace Cascade.Model.Serialization;

/// <summary>Thrown when text is not a valid current-version Cascade document.</summary>
public sealed class DocumentFormatException : Exception
{
    /// <summary>Creates an exception with a message.</summary>
    public DocumentFormatException(string message)
        : base(message)
    {
    }

    /// <summary>Creates an exception with a message and the error that caused it.</summary>
    public DocumentFormatException(string message, Exception innerException)
        : base(message, innerException)
    {
    }

    /// <summary>Creates an exception with a default message.</summary>
    public DocumentFormatException()
        : base("The text is not a valid Cascade document.")
    {
    }
}

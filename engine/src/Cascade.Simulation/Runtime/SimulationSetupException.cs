namespace Cascade.Simulation.Runtime;

/// <summary>The document cannot be simulated as it is, for a reason the message explains to the user.</summary>
public sealed class SimulationSetupException : Exception
{
    /// <summary>Creates the exception.</summary>
    public SimulationSetupException()
    {
    }

    /// <summary>Creates the exception with a user-facing message.</summary>
    /// <param name="message">What is wrong with the document.</param>
    public SimulationSetupException(string message)
        : base(message)
    {
    }

    /// <summary>Creates the exception with a user-facing message and its cause.</summary>
    /// <param name="message">What is wrong with the document.</param>
    /// <param name="innerException">The underlying failure.</param>
    public SimulationSetupException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}

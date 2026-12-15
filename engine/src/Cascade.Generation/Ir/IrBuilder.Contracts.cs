using Cascade.Generation.Naming;

namespace Cascade.Generation.Ir;

internal sealed partial class IrBuilder
{
    private void BuildContracts()
    {
        Dictionary<string, Contract> byId = _document.Contracts.ToDictionary(c => c.Id, StringComparer.Ordinal);
        foreach (Contract contract in _document.Contracts)
        {
            string? identity = contract.Fields.FirstOrDefault(f => f is { Type: FieldType.Guid, Required: true, List: false })?.Name;
            _contracts[contract.Id] = new ContractIr
            {
                Id = contract.Id,
                Name = Names.Pascal(contract.Name),
                Kind = contract.Kind.ToString().ToLowerInvariant(),
                Version = contract.Version,
                Fields = [.. contract.Fields.Select(f => BuildField(contract, f, f.Name == identity, byId))],
            };
        }
    }

    private ContractFieldIr BuildField(Contract owner, ContractField field, bool identity, Dictionary<string, Contract> byId)
    {
        string element = field.Type switch
        {
            FieldType.String => "string",
            FieldType.Int => "int",
            FieldType.Long => "long",
            FieldType.Decimal => "decimal",
            FieldType.Bool => "bool",
            FieldType.DateTime => "DateTimeOffset",
            FieldType.Guid => "Guid",
            FieldType.Ref => Names.Pascal(byId[field.RefContractId!].Name),
            _ => throw new ArgumentOutOfRangeException(nameof(field), field.Type, null),
        };
        bool referenceType = field.List || field.Type is FieldType.String or FieldType.Ref;
        string type = field.List ? $"IReadOnlyList<{element}>" : element;
        if (!field.Required)
        {
            type += "?";
        }

        return new ContractFieldIr
        {
            Property = Names.Pascal(field.Name),
            JsonName = Names.Camel(field.Name),
            Type = type,
            ElementType = element,
            Required = field.Required,
            List = field.List,
            IsReferenceType = referenceType,
            IsIdentity = identity,
            SampleExpression = field.Required ? Sample(owner, field, identity, byId) : "null",
            FluentRule = !field.Required ? string.Empty : field.Type switch
            {
                _ when field.List => "NotNull()",
                FieldType.String or FieldType.Guid => "NotEmpty()",
                FieldType.Ref => "NotNull()",
                _ => string.Empty,
            },
        };
    }

    private string Sample(Contract owner, ContractField field, bool identity, Dictionary<string, Contract> byId)
    {
        string single = field.Type switch
        {
            FieldType.String => $"\"sample-{Names.KebabFromPascal(Names.Pascal(field.Name))}\"",
            FieldType.Int => "1",
            FieldType.Long => "1L",
            FieldType.Decimal => "9.99m",
            FieldType.Bool => "true",
            FieldType.DateTime => "now",
            FieldType.Guid => identity ? "id" : "Guid.CreateVersion7()",
            FieldType.Ref => RefSample(owner, field, byId),
            _ => throw new ArgumentOutOfRangeException(nameof(field), field.Type, null),
        };
        if (!field.List)
        {
            return single;
        }

        // A list sample holds one element; an empty list breaks a reference cycle.
        return single == "null!" ? "[]" : $"[{single}]";
    }

    private string RefSample(Contract owner, ContractField field, Dictionary<string, Contract> byId)
    {
        Contract target = byId[field.RefContractId!];
        if (ReachesThroughRequiredRefs(target, owner.Id, byId, []))
        {
            if (!field.List)
            {
                Note($"Contract {owner.Name} and {target.Name} require each other; the sample leaves {owner.Name}.{field.Name} unset.", null);
            }

            return "null!";
        }

        return $"ContractSamples.{Names.Pascal(target.Name)}(Guid.CreateVersion7(), now)";
    }

    private static bool ReachesThroughRequiredRefs(Contract from, string targetId, Dictionary<string, Contract> byId, HashSet<string> visited)
    {
        if (from.Id == targetId)
        {
            return true;
        }

        if (!visited.Add(from.Id))
        {
            return false;
        }

        return from.Fields
            .Where(f => f is { Type: FieldType.Ref, Required: true } && f.RefContractId is not null && byId.ContainsKey(f.RefContractId))
            .Any(f => ReachesThroughRequiredRefs(byId[f.RefContractId!], targetId, byId, visited));
    }
}

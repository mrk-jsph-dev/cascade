using Cascade.Catalog.Licensing;

namespace Cascade.Catalog.Tests;

public sealed class LicensePolicyTests
{
    [Theory]
    [InlineData("MIT", LicenseClass.Permissive)]
    [InlineData("Apache-2.0 OR MPL-2.0", LicenseClass.Permissive)]
    [InlineData("MIT AND MPL-2.0", LicenseClass.WeakCopyleft)]
    [InlineData("GPL-3.0-only OR LGPL-3.0-only", LicenseClass.WeakCopyleft)]
    [InlineData("GPL-2.0-only WITH Classpath-exception-2.0", LicenseClass.StrongCopyleft)]
    [InlineData("LicenseRef-Microsoft-SQL-Server-Developer", LicenseClass.Commercial)]
    [InlineData("WTFPL", LicenseClass.Unknown)]
    [InlineData("(MIT OR Apache-2.0)", LicenseClass.Unknown)]
    [InlineData("", LicenseClass.Unknown)]
    public void Expressions_take_the_least_restrictive_alternative_and_the_most_restrictive_conjunct(string expression, LicenseClass expected)
    {
        Assert.Equal(expected, LicensePolicy.Classify(expression));
    }

    [Fact]
    public void Every_catalog_package_has_a_recognized_license()
    {
        foreach (Data.CatalogPackage package in CatalogSet.Embedded.Dependencies.Packages)
        {
            Assert.NotEqual(LicenseClass.Unknown, LicensePolicy.Classify(package.License));
        }
    }
}

import { describe, expect, it } from 'vitest'
import type { GenerationManifest, ManifestFile } from '~/engine/generation'
import { filesOfNode, fileTree, folderPaths, formatBytes, languageOf, totalBytes } from '~/generation/files'

const file = (path: string, nodeIds: string[] = [], bytes = 10): ManifestFile => ({ path, templateId: '', nodeIds, bytes, sha256: '' })

describe('fileTree', () => {
  it('nests files under their folders, folders first, both by name', () => {
    const tree = fileTree([file('src/B/Program.cs'), file('README.md'), file('src/A/A.csproj'), file('src/A/Data/Db.cs')])

    expect(tree.map(n => n.name)).toEqual(['src', 'README.md'])
    const src = tree[0]!
    expect(src.children.map(n => n.name)).toEqual(['A', 'B'])
    expect(src.children[0]!.children.map(n => `${n.kind}:${n.name}`)).toEqual(['folder:Data', 'file:A.csproj'])
    expect(folderPaths(tree)).toEqual(['src', 'src/A', 'src/A/Data', 'src/B'])
  })
})

describe('manifest helpers', () => {
  const manifest = { files: [file('a.cs', ['n1'], 100), file('b.cs', ['n1', 'n2'], 2048), file('c.json', [], 5)] } as GenerationManifest

  it('finds the files implementing a component', () => {
    expect(filesOfNode(manifest, 'n2').map(f => f.path)).toEqual(['b.cs'])
  })

  it('sums and formats sizes', () => {
    expect(totalBytes(manifest)).toBe(2153)
    expect(formatBytes(312)).toBe('312 B')
    expect(formatBytes(2153)).toBe('2 KB')
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB')
  })

  it.each([
    ['src/A/Program.cs', 'csharp'],
    ['src/A/Dockerfile', 'dockerfile'],
    ['docker-compose.yml', 'yaml'],
    ['src/A/A.csproj', 'xml'],
    ['Directory.Packages.props', 'xml'],
    ['src/A/Data/Migrations/Orders/0001_create_tables.sql', 'sql'],
    ['.gitignore', 'plaintext'],
  ])('picks the viewer language of %s', (path, language) => {
    expect(languageOf(path)).toBe(language)
  })
})

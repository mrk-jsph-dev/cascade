// Pure helpers over the generation manifest: the file tree, sizes, and the mapping between
// architecture components and the files that implement them.
import type { GenerationManifest, ManifestFile } from '~/engine/generation'

export interface FileTreeNode {
  /** Path from the root; folders end without a slash. */
  path: string
  name: string
  kind: 'folder' | 'file'
  children: FileTreeNode[]
  file?: ManifestFile
}

/**
 * Builds a folder tree from manifest paths. Folders come before files, and both are ordered by
 * name (ordinal), matching the order of the archive.
 */
export function fileTree(files: readonly ManifestFile[]): FileTreeNode[] {
  const root: FileTreeNode = { path: '', name: '', kind: 'folder', children: [] }
  for (const file of files) {
    const parts = file.path.split('/')
    let folder = root
    for (let i = 0; i < parts.length - 1; i++) {
      const path = parts.slice(0, i + 1).join('/')
      let next = folder.children.find(c => c.kind === 'folder' && c.path === path)
      if (!next) {
        next = { path, name: parts[i]!, kind: 'folder', children: [] }
        folder.children.push(next)
      }
      folder = next
    }
    folder.children.push({ path: file.path, name: parts.at(-1)!, kind: 'file', children: [], file })
  }

  const order = (nodes: FileTreeNode[]): FileTreeNode[] => nodes
    .toSorted((a, b) => (a.kind === b.kind ? (a.name < b.name ? -1 : a.name > b.name ? 1 : 0) : a.kind === 'folder' ? -1 : 1))
    .map(n => ({ ...n, children: order(n.children) }))
  return order(root.children)
}

/** Paths of every folder in the tree, so a tree can start fully expanded. */
export function folderPaths(nodes: readonly FileTreeNode[]): string[] {
  return nodes.flatMap(n => (n.kind === 'folder' ? [n.path, ...folderPaths(n.children)] : []))
}

/** Files that implement a component, in manifest order. */
export function filesOfNode(manifest: GenerationManifest, nodeId: string): ManifestFile[] {
  return manifest.files.filter(f => f.nodeIds.includes(nodeId))
}

/** Total UTF-8 size of the generated files, before compression. */
export function totalBytes(manifest: GenerationManifest): number {
  return manifest.files.reduce((sum, f) => sum + f.bytes, 0)
}

/** "1.2 MB", "84 KB", "312 B": binary multiples, as file managers show them. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** Monaco language id for a generated file. */
export function languageOf(path: string): string {
  const name = path.slice(path.lastIndexOf('/') + 1)
  if (name === 'Dockerfile') return 'dockerfile'
  const extension = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1) : ''
  switch (extension) {
    case 'cs': return 'csharp'
    case 'json': return 'json'
    case 'yml':
    case 'yaml': return 'yaml'
    case 'md': return 'markdown'
    case 'sql': return 'sql'
    case 'csproj':
    case 'props':
    case 'slnx': return 'xml'
    default: return 'plaintext'
  }
}

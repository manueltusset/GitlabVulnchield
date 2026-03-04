import type { GitLabGroup } from "./types";

export interface TreeNode {
  /** full_path do grupo (ou segmento virtual se nao existe como grupo real) */
  path: string;
  name: string;
  /** Grupo real da API (null para nodos virtuais/namespace) */
  group: GitLabGroup | null;
  children: TreeNode[];
  depth: number;
}

/** Constroi arvore hierarquica a partir de lista flat de grupos */
export function buildGroupTree(groups: GitLabGroup[]): TreeNode[] {
  const nodeMap = new Map<string, TreeNode>();

  // Ordenar por full_path para processar pais antes de filhos
  const sorted = [...groups].sort((a, b) =>
    a.full_path.localeCompare(b.full_path)
  );

  for (const group of sorted) {
    const parts = group.full_path.split("/");

    // Garante que ancestrais existam como nodos virtuais
    for (let i = 0; i < parts.length - 1; i++) {
      const ancestorPath = parts.slice(0, i + 1).join("/");
      if (!nodeMap.has(ancestorPath)) {
        nodeMap.set(ancestorPath, {
          path: ancestorPath,
          name: parts[i],
          group: null,
          children: [],
          depth: i,
        });
      }
    }

    // Cria ou atualiza o nodo real
    const existing = nodeMap.get(group.full_path);
    if (existing) {
      existing.group = group;
      existing.name = group.name;
    } else {
      nodeMap.set(group.full_path, {
        path: group.full_path,
        name: group.name,
        group,
        children: [],
        depth: parts.length - 1,
      });
    }
  }

  // Conectar filhos aos pais
  for (const [path, node] of nodeMap) {
    const lastSlash = path.lastIndexOf("/");
    if (lastSlash > 0) {
      const parentPath = path.substring(0, lastSlash);
      const parent = nodeMap.get(parentPath);
      if (parent) {
        parent.children.push(node);
      }
    }
  }

  // Retorna apenas nodos raiz (sem pai no map)
  const roots: TreeNode[] = [];
  for (const [path, node] of nodeMap) {
    const lastSlash = path.lastIndexOf("/");
    if (lastSlash <= 0) {
      roots.push(node);
    } else {
      const parentPath = path.substring(0, lastSlash);
      if (!nodeMap.has(parentPath)) {
        roots.push(node);
      }
    }
  }

  return roots.sort((a, b) => a.name.localeCompare(b.name));
}

/** Coleta todos os full_paths reais (nao virtuais) de um nodo e seus filhos */
export function collectGroupPaths(node: TreeNode): string[] {
  const paths: string[] = [];
  if (node.group) {
    paths.push(node.path);
  }
  for (const child of node.children) {
    paths.push(...collectGroupPaths(child));
  }
  return paths;
}

/** Verifica se um nodo ou seus filhos correspondem a busca */
export function matchesSearch(node: TreeNode, query: string): boolean {
  const q = query.toLowerCase();
  if (
    node.name.toLowerCase().includes(q) ||
    node.path.toLowerCase().includes(q)
  ) {
    return true;
  }
  return node.children.some((child) => matchesSearch(child, q));
}

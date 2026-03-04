import { useState, useMemo, useCallback } from "react";
import { Search, ChevronRight, ChevronDown, FolderOpen, Folder } from "lucide-react";
import type { GitLabGroup } from "@/lib/types";
import {
  buildGroupTree,
  collectGroupPaths,
  matchesSearch,
  type TreeNode,
} from "@/lib/group-tree";

interface GroupTreeSelectorProps {
  groups: GitLabGroup[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

export function GroupTreeSelector({
  groups,
  selected,
  onChange,
}: GroupTreeSelectorProps) {
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const tree = useMemo(() => buildGroupTree(groups), [groups]);

  // Expande todos ao montar pela primeira vez
  useMemo(() => {
    const all = new Set<string>();
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        if (n.children.length > 0) all.add(n.path);
        walk(n.children);
      }
    };
    walk(tree);
    setExpanded(all);
  }, [tree]);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const toggleExpand = useCallback((path: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const toggleSelect = useCallback(
    (node: TreeNode) => {
      const paths = collectGroupPaths(node);
      const allSelected = paths.every((p) => selectedSet.has(p));

      if (allSelected) {
        onChange(selected.filter((s) => !paths.includes(s)));
      } else {
        const merged = new Set([...selected, ...paths]);
        onChange([...merged]);
      }
    },
    [selected, selectedSet, onChange]
  );

  const getCheckState = useCallback(
    (node: TreeNode): "checked" | "unchecked" | "indeterminate" => {
      const paths = collectGroupPaths(node);
      if (paths.length === 0) return "unchecked";
      const checked = paths.filter((p) => selectedSet.has(p)).length;
      if (checked === 0) return "unchecked";
      if (checked === paths.length) return "checked";
      return "indeterminate";
    },
    [selectedSet]
  );

  const totalReal = groups.length;
  const selectedCount = selected.length;

  return (
    <div className="space-y-3">
      {/* Header com contagem */}
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {selectedCount} of {totalReal} selected
        </span>
        {selectedCount > 0 && (
          <button
            onClick={() => onChange([])}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search groups..."
          className="w-full bg-background border border-border rounded-md pl-8 pr-3 py-1.5 text-sm outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-colors"
        />
      </div>

      {/* Arvore */}
      <div className="max-h-80 overflow-y-auto rounded-md border border-border bg-background/50">
        {tree.length === 0 ? (
          <div className="text-xs text-muted-foreground text-center py-8">
            No groups found
          </div>
        ) : (
          tree.map((node) => (
            <TreeRow
              key={node.path}
              node={node}
              search={search}
              expanded={expanded}
              toggleExpand={toggleExpand}
              toggleSelect={toggleSelect}
              getCheckState={getCheckState}
            />
          ))
        )}
      </div>
    </div>
  );
}

interface TreeRowProps {
  node: TreeNode;
  search: string;
  expanded: Set<string>;
  toggleExpand: (path: string) => void;
  toggleSelect: (node: TreeNode) => void;
  getCheckState: (node: TreeNode) => "checked" | "unchecked" | "indeterminate";
}

function TreeRow({
  node,
  search,
  expanded,
  toggleExpand,
  toggleSelect,
  getCheckState,
}: TreeRowProps) {
  if (search && !matchesSearch(node, search)) return null;

  const hasChildren = node.children.length > 0;
  const isExpanded = expanded.has(node.path) || search.length > 0;
  const checkState = getCheckState(node);
  const isReal = node.group !== null;

  return (
    <>
      <div
        className="flex items-center gap-1.5 px-2 py-1.5 hover:bg-accent/40 transition-colors cursor-pointer group"
        style={{ paddingLeft: `${node.depth * 16 + 8}px` }}
        onClick={() => {
          if (isReal || hasChildren) toggleSelect(node);
        }}
      >
        {/* Expand/collapse */}
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand(node.path);
            }}
            className="p-0.5 rounded hover:bg-accent transition-colors shrink-0"
          >
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </button>
        ) : (
          <span className="w-[18px] shrink-0" />
        )}

        {/* Checkbox */}
        <div
          className={`w-4 h-4 rounded border-2 shrink-0 flex items-center justify-center transition-all ${
            checkState === "checked"
              ? "bg-primary border-primary"
              : checkState === "indeterminate"
              ? "border-primary bg-primary/20"
              : "border-border group-hover:border-muted-foreground"
          }`}
        >
          {checkState === "checked" && (
            <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-primary-foreground">
              <path
                d="M2 6l3 3 5-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
          {checkState === "indeterminate" && (
            <div className="w-2 h-0.5 bg-primary rounded-full" />
          )}
        </div>

        {/* Icone de pasta */}
        {hasChildren ? (
          <FolderOpen className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        ) : (
          <Folder className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        )}

        {/* Nome e path */}
        <div className="min-w-0 flex-1">
          <span className={`text-sm truncate block ${isReal ? "font-medium" : "text-muted-foreground italic"}`}>
            {node.name}
          </span>
        </div>

        {!isReal && (
          <span className="text-[10px] text-muted-foreground/60 shrink-0">namespace</span>
        )}
      </div>

      {/* Filhos */}
      {hasChildren && isExpanded &&
        node.children
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((child) => (
            <TreeRow
              key={child.path}
              node={child}
              search={search}
              expanded={expanded}
              toggleExpand={toggleExpand}
              toggleSelect={toggleSelect}
              getCheckState={getCheckState}
            />
          ))}
    </>
  );
}

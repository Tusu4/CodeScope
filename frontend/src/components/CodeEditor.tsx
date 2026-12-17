import { useEffect, useMemo, useRef, useState } from "react";
import CodeMirror, { type ReactCodeMirrorRef } from "@uiw/react-codemirror";
import { python } from "@codemirror/lang-python";
import { indentWithTab } from "@codemirror/commands";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Prec, RangeSet, StateEffect, StateField, type Extension, type Text } from "@codemirror/state";
import {
  Decoration,
  EditorView,
  GutterMarker,
  gutterLineClass,
  keymap,
  type DecorationSet,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { Code2Icon } from "./icons";
import { Badge, IndeterminateBar, Panel, PanelHeader } from "./ui";

// --- "current trace line" highlight: warm apricot band + orange gutter number -------------------

const setActiveLine = StateEffect.define<number | null>();

class ActiveGutterMarker extends GutterMarker {
  elementClass = "cm-trace-gutter";
}
const gutterMarker = new ActiveGutterMarker();
const lineDecoration = Decoration.line({ class: "cm-trace-line" });

interface ActiveLineState {
  line: number | null;
  decorations: DecorationSet;
  gutter: RangeSet<GutterMarker>;
}

const EMPTY_ACTIVE_LINE: ActiveLineState = {
  line: null,
  decorations: Decoration.none,
  gutter: RangeSet.empty,
};

function buildActiveLine(doc: Text, line: number | null): ActiveLineState {
  if (line === null || line < 1 || line > doc.lines) return EMPTY_ACTIVE_LINE;
  const from = doc.line(line).from;
  return {
    line,
    decorations: Decoration.set([lineDecoration.range(from)]),
    gutter: RangeSet.of([gutterMarker.range(from)]),
  };
}

const activeLineField = StateField.define<ActiveLineState>({
  create: () => EMPTY_ACTIVE_LINE,
  update(value, transaction) {
    for (const effect of transaction.effects) {
      if (effect.is(setActiveLine)) return buildActiveLine(transaction.state.doc, effect.value);
    }
    if (transaction.docChanged && value.line !== null) {
      return buildActiveLine(transaction.state.doc, value.line);
    }
    return value;
  },
  provide: (field) => [
    EditorView.decorations.from(field, (value) => value.decorations),
    gutterLineClass.from(field, (value) => value.gutter),
  ],
});

// --- light warm theme --------------------------------------------------------------------------

const warmTheme = EditorView.theme(
  {
    "&": {
      backgroundColor: "#FFFFFF",
      color: "#1E293B",
      fontSize: "14px",
      height: "100%",
    },
    ".cm-scroller": {
      fontFamily: '"JetBrains Mono", "Fira Code", Consolas, monospace',
      lineHeight: "1.7",
      overflow: "auto",
    },
    ".cm-content": { caretColor: "#F97316", padding: "10px 0" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#F97316", borderLeftWidth: "2px" },
    "&.cm-focused": { outline: "none" },
    ".cm-gutters": {
      backgroundColor: "#FFFBF7",
      color: "#94A3B8",
      border: "none",
      borderRight: "1px solid #F3E8DD",
    },
    ".cm-lineNumbers .cm-gutterElement": { padding: "0 12px 0 16px", minWidth: "40px" },
    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground": {
      backgroundColor: "#FED7AA !important",
    },
    ".cm-line": { padding: "0 14px 0 6px" },
    ".cm-trace-line": {
      backgroundColor: "#FFEDD5",
      boxShadow: "inset 3px 0 0 #F97316",
    },
    ".cm-trace-gutter": {
      backgroundColor: "#FFEDD5",
      color: "#EA580C",
      fontWeight: "700",
    },
  },
  { dark: false },
);

const warmHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword], color: "#C2410C", fontWeight: "600" },
  { tag: [t.string, t.special(t.string)], color: "#A16207" },
  { tag: [t.number, t.bool, t.null], color: "#EA580C" },
  { tag: t.comment, color: "#94A3B8", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName), t.definition(t.variableName)], color: "#9A3412" },
  { tag: [t.className, t.typeName], color: "#9A3412", fontWeight: "600" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "#64748B" },
  { tag: t.self, color: "#C2410C", fontStyle: "italic" },
]);

const STATIC_EXTENSIONS: Extension[] = [
  python(),
  warmTheme,
  syntaxHighlighting(warmHighlight),
  activeLineField,
  keymap.of([indentWithTab]),
];

// --- component ---------------------------------------------------------------------------------

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  /** 1-based line to highlight and scroll to (null = none) */
  activeLine: number | null;
  onRun: () => void;
  running: boolean;
  /** the code was edited after the displayed trace was recorded */
  stale: boolean;
}

export function CodeEditor({ value, onChange, activeLine, onRun, running, stale }: CodeEditorProps) {
  const editorRef = useRef<ReactCodeMirrorRef>(null);
  const [ready, setReady] = useState(false);
  const runRef = useRef(onRun);
  runRef.current = onRun;

  const extensions = useMemo<Extension[]>(
    () => [
      ...STATIC_EXTENSIONS,
      Prec.highest(
        keymap.of([
          {
            key: "Mod-Enter",
            run: () => {
              runRef.current();
              return true;
            },
          },
        ]),
      ),
    ],
    [],
  );

  useEffect(() => {
    const view = editorRef.current?.view;
    if (!view || !ready) return;
    const effects: StateEffect<unknown>[] = [setActiveLine.of(activeLine)];
    if (activeLine !== null && activeLine >= 1 && activeLine <= view.state.doc.lines) {
      effects.push(
        EditorView.scrollIntoView(view.state.doc.line(activeLine).from, {
          y: "nearest",
          yMargin: 56,
        }),
      );
    }
    view.dispatch({ effects });
  }, [activeLine, ready]);

  return (
    <Panel className="min-h-[340px] lg:min-h-0 lg:flex-1">
      <PanelHeader
        icon={<Code2Icon className="h-4 w-4" />}
        title="main.py"
        right={
          stale ? (
            <Badge tone="warn">Edited since the last run</Badge>
          ) : (
            <span className="text-[13px] text-muted">Python</span>
          )
        }
      />
      <IndeterminateBar active={running} />
      <div className="min-h-0 flex-1">
        <CodeMirror
          ref={editorRef}
          value={value}
          height="100%"
          theme="none"
          className="h-full"
          extensions={extensions}
          onChange={(next) => onChange(next)}
          onCreateEditor={() => setReady(true)}
          basicSetup={{
            lineNumbers: true,
            foldGutter: false,
            highlightActiveLine: false,
            highlightActiveLineGutter: false,
            dropCursor: false,
            allowMultipleSelections: false,
            autocompletion: false,
            searchKeymap: false,
            drawSelection: true,
            bracketMatching: true,
            closeBrackets: true,
            indentOnInput: true,
            history: true,
          }}
        />
      </div>
    </Panel>
  );
}

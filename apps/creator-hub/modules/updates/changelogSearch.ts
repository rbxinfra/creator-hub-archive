import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import type { CreatorUpdatesChangelogPost } from '@modules/clients/creatorUpdatesApi';

const takeawayMarkdownParser = unified();
takeawayMarkdownParser.use(remarkParse);
takeawayMarkdownParser.use(remarkGfm);
const takeawaySearchTexts = new WeakMap<
  CreatorUpdatesChangelogPost,
  { markdown: string; text: string }
>();
const MARKDOWN_BLOCK_CONTAINERS = new Set([
  'root',
  'blockquote',
  'list',
  'listItem',
  'table',
  'tableRow',
]);

type MarkdownNode = {
  type: string;
  value?: string;
  identifier?: string;
  children?: readonly MarkdownNode[];
};

const getMarkdownText = (root: MarkdownNode): string => {
  const footnoteReferences = new Set<string>();
  const footnoteDefinitions = new Map<string, readonly MarkdownNode[]>();

  const readText = ({ type, value, identifier, children }: MarkdownNode): string => {
    switch (type) {
      case 'break':
        return ' ';
      case 'footnoteReference':
        if (identifier) {
          footnoteReferences.add(identifier);
        }
        return '';
      case 'footnoteDefinition':
        if (identifier && children && !footnoteDefinitions.has(identifier)) {
          footnoteDefinitions.set(identifier, children);
        }
        return '';
      default:
        return children
          ? children.map(readText).join(MARKDOWN_BLOCK_CONTAINERS.has(type) ? ' ' : '')
          : (value ?? '');
    }
  };

  const text = [readText(root)];
  // ReactMarkdown places footnotes after the body in reference order.
  for (const identifier of footnoteReferences) {
    const definition = footnoteDefinitions.get(identifier);
    if (definition) {
      text.push(definition.map(readText).join(' '));
    }
  }
  return text.join(' ');
};

const normalizeSearchWhitespace = (text: string) => text.replaceAll(/\s+/g, ' ');

function matchesSearch(post: CreatorUpdatesChangelogPost, query: string, visibleQuery: string) {
  const { title, keyTakeaways } = post;
  if (typeof title === 'string' && title.toLowerCase().includes(query)) {
    return true;
  }

  if (typeof keyTakeaways !== 'string') {
    return false;
  }

  if (keyTakeaways.toLowerCase().includes(query)) {
    return true;
  }

  const cached = takeawaySearchTexts.get(post);
  if (cached?.markdown === keyTakeaways) {
    return cached.text.includes(visibleQuery);
  }

  const text = normalizeSearchWhitespace(
    getMarkdownText(takeawayMarkdownParser.parse(keyTakeaways)),
  ).toLowerCase();
  takeawaySearchTexts.set(post, { markdown: keyTakeaways, text });
  return text.includes(visibleQuery);
}

export function createChangelogSearchPredicate(query: string) {
  const visibleQuery = normalizeSearchWhitespace(query);
  return (post: CreatorUpdatesChangelogPost) => matchesSearch(post, query, visibleQuery);
}

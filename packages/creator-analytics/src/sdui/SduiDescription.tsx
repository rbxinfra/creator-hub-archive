import React, { type ReactNode } from 'react';
import { Link } from '@rbx/foundation-ui';
import { useAnalyticsHost } from '../core/host/AnalyticsHostProvider';
import type { RichTranslationFormatter } from '../core/types/metadata';
import { isSafeDescriptionLinkUrl } from './isSafeDescriptionLinkUrl';
import type { AnalyticsSduiSurfaceLayoutNode, AnalyticsSduiText } from './types';

type Links = NonNullable<AnalyticsSduiSurfaceLayoutNode['descriptionLinks']>;

const interpolate = (template: string, params?: Readonly<Record<string, string>>) =>
  template.replaceAll(/\{([^{}]+)\}/g, (token, key: string) => params?.[key] ?? token);

function DescriptionLink({
  link,
  underline,
  children,
}: {
  readonly link: Links[string];
  readonly underline?: boolean;
  readonly children: ReactNode;
}) {
  const HostLink = useAnalyticsHost().LinkComponent;
  // @rbx/intl wraps even an empty pair of tags in a Fragment.
  if (
    children == null ||
    children === '' ||
    (React.isValidElement<{ children?: ReactNode }>(children) &&
      children.type === React.Fragment &&
      React.Children.count(children.props.children) === 0)
  ) {
    return null;
  }
  // Direct documents can be supplied without going through the wire adapter.
  if (!isSafeDescriptionLinkUrl(link.url)) {
    return <>{children}</>;
  }
  const style = {
    variant: 'Inline',
    underline: underline ? 'always' : 'hover',
    isExternal: link.isExternal ?? false,
  } as const;
  return HostLink ? (
    <Link {...style} asChild>
      <HostLink href={link.url}>{children}</HostLink>
    </Link>
  ) : (
    <Link {...style} href={link.url}>
      {children}
    </Link>
  );
}

/** Literal FormText, including saved fallbacks and hosts without a rich translator. */
function renderLiteral(text: string, links: Links, underline?: boolean) {
  const pieces: ReactNode[] = [];
  let cursor = 0;
  const markers = /\{([\w-]+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = markers.exec(text)) !== null) {
    const name = match[1];
    if (!Object.hasOwn(links, name)) {
      continue;
    }
    const link = links[name];
    const closeMarker = `{/${name}}`;
    const end = text.indexOf(closeMarker, markers.lastIndex);
    const label = end === -1 ? link.text : text.slice(markers.lastIndex, end);
    if (label === undefined) {
      continue;
    }
    if (cursor < match.index) {
      pieces.push(<span key={`text-${cursor}`}>{text.slice(cursor, match.index)}</span>);
    }
    if (label) {
      pieces.push(
        <DescriptionLink key={match.index} link={link} underline={underline}>
          {label}
        </DescriptionLink>,
      );
    }
    cursor = end === -1 ? markers.lastIndex : end + closeMarker.length;
    markers.lastIndex = cursor;
  }
  if (cursor < text.length) {
    pieces.push(<span key={`text-${cursor}`}>{text.slice(cursor)}</span>);
  }
  return <span>{pieces}</span>;
}

export function SduiDescription({
  text,
  links,
  underline,
}: {
  readonly text: AnalyticsSduiText;
  readonly links: Links;
  readonly underline?: boolean;
}) {
  const { translate, translateHTML } = useAnalyticsHost();
  if (typeof text === 'string') {
    return renderLiteral(text, links, underline);
  }

  const descriptor = { key: text.key, namespace: text.namespace };
  let translated: ReactNode;
  if (translateHTML) {
    const tags: NonNullable<Parameters<RichTranslationFormatter>[1]> = [];
    const params = Object.entries(text.params ?? {});
    // Keep literal scalar values from becoming new rich-text tokens after
    // interpolation. Known link aliases below are replaced with renderers.
    const args = new Map<string, ReactNode>(
      params.map(([name, value]) => [name, value.includes('{') ? <span>{value}</span> : value]),
    );
    // A v1 descriptor maps bundle argument names to FormText markers, e.g.
    // linkStart -> {engagementDocs}, linkEnd -> {/engagementDocs}. Bind by name,
    // not by declaration order: the locale can omit, repeat or reorder links.
    const aliases = new Map(params.map(([arg, marker]) => [marker, arg]));
    // Older descriptors may put markers directly in a locale with no declared
    // close alias. The saved template determines whether even a labelled link
    // is bare or paired; do not guess from its default label.
    const template = Object.keys(links).some((name) => !aliases.has(`{/${name}}`))
      ? translateHTML(descriptor)
      : undefined;
    const tokens = typeof template === 'string' ? (template.match(/\{[^{}]+\}/g) ?? []) : undefined;
    for (const token of tokens ?? []) {
      const name = token.slice(1, -1);
      if (!args.has(name)) {
        args.set(name, <span>{token}</span>);
      }
    }
    for (const [name, link] of Object.entries(links)) {
      const opening = aliases.get(`{${name}}`) ?? name;
      const closing = aliases.get(`{/${name}}`) ?? `/${name}`;
      const content = (chunks: ReactNode) => (
        <DescriptionLink link={link} underline={underline}>
          {chunks}
        </DescriptionLink>
      );
      const closes = tokens?.filter((token) => token === `{${closing}}`).length;
      if (
        closes &&
        tokens?.filter((token) => token === `{${opening}}`).length !== closes &&
        typeof template === 'string'
      ) {
        // A single token can be both paired and bare in FormText. A tag and
        // a JSX argument with the same name cannot express that in translateHTML.
        return renderLiteral(interpolate(template, text.params), links, underline);
      }
      if (
        closes === undefined ? aliases.has(`{/${name}}`) || link.text === undefined : closes > 0
      ) {
        args.delete(opening);
        args.delete(closing);
        tags.push({ opening, closing, content });
      } else {
        args.set(opening, link.text ? content(link.text) : <span>{link.text ?? `{${name}}`}</span>);
      }
    }
    translated = translateHTML(descriptor, tags, Object.fromEntries(args));
    if (translated != null && translated !== '' && translated !== text.key) {
      return <span>{translated}</span>;
    }
  } else {
    const literal = translate(descriptor, text.params);
    if (literal && literal !== text.key) {
      return renderLiteral(literal, links, underline);
    }
    translated = literal;
  }
  if (text.fallback === undefined) {
    return translated;
  }
  return renderLiteral(interpolate(text.fallback, text.params), links, underline);
}

import Parser from 'rss-parser';

export interface ParsedFeedItem {
  title?: string;
  link?: string;
  guid?: string;
  pubDate?: string;
  isoDate?: string;
  creator?: string;
  author?: string;
  contentSnippet?: string;
  content?: string;
  summary?: string;
  'content:encoded'?: string;
  categories?: Array<string | { _?: string }>;
}

export interface ParsedFeed {
  title?: string;
  link?: string;
  items: ParsedFeedItem[];
}

export class RSSParserService {
  private readonly parser: Parser<Record<string, unknown>, ParsedFeedItem>;

  constructor() {
    this.parser = new Parser<Record<string, unknown>, ParsedFeedItem>({
      customFields: {
        item: [
          ['content:encoded', 'content:encoded'],
          ['dc:creator', 'creator'],
          ['summary', 'summary'],
          ['author', 'author'],
        ],
      },
    });
  }

  async parseXml(xml: string): Promise<ParsedFeed> {
    const trimmed = xml.trim();
    if (!trimmed.includes('<rss') && !trimmed.includes('<feed') && !trimmed.includes('<rdf:RDF')) {
      throw new Error('Response does not appear to be a valid RSS or Atom XML feed');
    }

    const parsed = await this.parser.parseString(trimmed);
    return {
      title: parsed.title,
      link: parsed.link,
      items: (parsed.items ?? []) as ParsedFeedItem[],
    };
  }
}

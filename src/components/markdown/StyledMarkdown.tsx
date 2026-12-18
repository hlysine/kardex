import Markdown from 'markdown-to-jsx';
import './styledMarkdown.css';

export default function StyledMarkdown({ children }: { children: string }) {
  return <Markdown className="markdown">{children}</Markdown>;
}

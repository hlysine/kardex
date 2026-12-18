import { memo } from 'react';
import Markdown from 'markdown-to-jsx';
import './styledMarkdown.css';

interface MarkdownProps {
  children: string;
}

export default memo(function StyledMarkdown({ children }: MarkdownProps) {
  return <Markdown className="markdown">{children}</Markdown>;
});

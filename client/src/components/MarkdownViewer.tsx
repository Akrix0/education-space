import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';

interface MarkdownViewerProps {
  content: string;
  emptyText?: string;
}

export default function MarkdownViewer({
  content,
  emptyText = 'Конспект поки що порожній.',
}: MarkdownViewerProps) {
  if (!content.trim()) {
    return <p className="muted-text">{emptyText}</p>;
  }

  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
        {content}
      </ReactMarkdown>
    </div>
  );
}

import ReactMarkdown, { defaultUrlTransform, type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { cn } from "@/lib/utils";

const WCA_ORIGIN = "https://www.worldcubeassociation.org";

// Ảnh và liên kết kiểu "/..." trong bài của ban tổ chức là địa chỉ trên trang WCA.
const urlTransform = (url: string) => defaultUrlTransform(url.startsWith("/") && !url.startsWith("//") ? WCA_ORIGIN + url : url);

const heading: Components["h1"] = ({ children }) => <h6 className="m-0 mt-1 text-sm font-bold text-ink">{children}</h6>;
const bigHeading: Components["h1"] = ({ children }) => <h6 className="m-0 mt-1 text-base font-bold text-ink">{children}</h6>;

const components: Components = {
  h1: bigHeading,
  h2: bigHeading,
  h3: heading,
  h4: heading,
  h5: heading,
  h6: heading,
  p: ({ children }) => <p className="m-0 whitespace-pre-line">{children}</p>,
  // Dấu xuống dòng vẫn còn trong văn bản và đã được whitespace-pre-line giữ lại.
  br: () => null,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
      {children}
    </a>
  ),
  ul: ({ children }) => <ul className="m-0 flex list-disc flex-col gap-1 pl-5">{children}</ul>,
  ol: ({ children, start }) => (
    <ol start={start} className="m-0 flex list-decimal flex-col gap-1 pl-5">
      {children}
    </ol>
  ),
  hr: () => <hr className="my-1 h-px border-0 bg-surface-2" />,
  img: ({ src, alt }) => (src ? <img src={src} alt={alt ?? ""} loading="lazy" referrerPolicy="no-referrer" className="h-auto max-w-full rounded-2xl" /> : null),
  blockquote: ({ children }) => <blockquote className="m-0 flex flex-col gap-2 rounded-2xl bg-surface-2 px-3 py-2">{children}</blockquote>,
  code: ({ children }) => <code className="rounded bg-surface-2 px-1 font-mono">{children}</code>,
  pre: ({ children }) => <pre className="m-0 overflow-x-auto">{children}</pre>,
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table className="w-full text-left">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="px-2 py-1 align-top font-semibold">{children}</th>,
  td: ({ children }) => <td className="px-2 py-1 align-top">{children}</td>,
};

/** Điều kiện và thông tin giải do ban tổ chức viết bằng Markdown trên WCA. HTML thô bị bỏ qua. */
export function OrganizerText({ source, className }: { source: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2 break-words text-sm text-ink [overflow-wrap:anywhere]", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components} urlTransform={urlTransform} skipHtml>
        {source}
      </ReactMarkdown>
    </div>
  );
}

import { Prism } from "react-syntax-highlighter";
import { oneLight, vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";
import { codeBlockStyle } from "./codeBlockStyle";

type CodeHighlighterProps = {
  scheme: "light" | "dark";
  language: string;
  code: string;
};

/** 单独成包：Prism 体积大，只在正文出现代码块时加载 */
export default function CodeHighlighter({ scheme, language, code }: CodeHighlighterProps) {
  return (
    <Prism
      style={scheme === "light" ? oneLight : vscDarkPlus}
      language={language}
      PreTag="div"
      customStyle={codeBlockStyle}
    >
      {code}
    </Prism>
  );
}

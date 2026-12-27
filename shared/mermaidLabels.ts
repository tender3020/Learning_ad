/** 为含特殊字符的节点标签加双引号，降低渲染失败率。标签里可以再套一层方括号，如 score[0] */
export function quoteMermaidLabels(code: string): string {
  return code.replace(
    /(\w+)\[(?!")((?:[^[\]"\n]|\[[^[\]"\n]*\])+)\]/g,
    (_match, id: string, label: string) => {
      const trimmed = label.trim();
      if (/["()[\]]|[:/]|²|³|×|÷/.test(trimmed)) {
        return `${id}["${trimmed.replace(/"/g, "'")}"]`;
      }
      return `${id}[${trimmed}]`;
    },
  );
}

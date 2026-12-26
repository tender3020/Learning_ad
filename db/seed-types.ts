export type PromptSeedPurpose = "detect" | "assessment" | "outline" | "content" | "qa";

export type ComponentSeed = {
  key: string;
  category: "role" | "rule" | "constraint" | "format" | "example" | "context";
  scope: "common" | "type" | "purpose";
  typeKey?: string;
  purpose?: PromptSeedPurpose;
  title: string;
  content: string;
  variables?: string[];
};

export type TemplateSeed = {
  key: string;
  typeKey?: string;
  purpose: PromptSeedPurpose;
  name: string;
  description?: string;
  temperature: number;
  maxTokens: number;
  responseFormat: "json_object" | "text" | "stream";
  items: Array<{ componentKey: string; slot: "system" | "user"; sort: number }>;
};

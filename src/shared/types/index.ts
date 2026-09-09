export interface Message {
  role: 'user' | 'model';
  content: string;
  images?: string[];
}

export interface ScrapedPageData {
  title: string;
  url: string;
  content: string;
}

export interface LLMProvider {
  name: string;
  answerQuestion(context: string, question: string, history: Message[], images?: string[]): Promise<string>;
}

export type ExtMessage =
  | { action: 'SCRAPE_PAGE' }
  | { 
      action: 'ASK_QUESTION'; 
      payload: { 
        context: string; 
        question: string; 
        history: Message[]; 
        images?: string[];
        tabId?: number;
        includeContext?: boolean;
      } 
    };

export type ExtResponse =
  | { status: 'SUCCESS'; data: any }
  | { status: 'ERROR'; error: string; code?: string };

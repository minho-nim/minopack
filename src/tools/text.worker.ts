import { processText } from "./textProcess";
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ result: processText(data) });
  } catch (e) {
    self.postMessage({
      error: e instanceof Error ? e.message : "글을 정리할 수 없어요.",
    });
  }
};

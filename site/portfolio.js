export const profile={
  github:'https://github.com/Yugthakkar',
  linkedin:'https://www.linkedin.com/in/yug-thakkar-1194821b9/',
  email:'yugthakkar094@gmail.com',
  leetcode:'https://leetcode.com/u/Yug_H_Thakkar/',
  kaggle:'https://www.kaggle.com/yugthakkar',
  skills:[
    ['Agent engineering','Context engineering, harness engineering, tool calling, agent loops, permission checks, agent evaluation'],
    ['LLMs & retrieval','LangChain, LangGraph, LangSmith, Hugging Face Transformers, RAG, FAISS, ChromaDB'],
    ['Machine learning','PyTorch, TensorFlow, Keras, scikit-learn, OpenCV, NumPy, pandas, model evaluation'],
    ['Backend & data','Python, Java, JavaScript, SQL, REST APIs, PostgreSQL, MySQL, MongoDB'],
    ['Development','Git, GitHub, Jupyter, n8n, Claude Code, Wireshark']
  ],
}
export const projects=[
 {
  title:'THOR',topic:'Agent harness',repo:'THOR',
  stack:'Python · Gemini · NVIDIA API',
  lead:'How does a coding agent decide what to do next and when to stop?',
  body:'I built THOR, a Python harness that connects a language model to six coding tools. It can read, write and edit files, list directories, search code and run shell commands.',
  focus:'THOR checks permissions before each tool call and feeds the result or error back to the model. When the agent reaches its turn limit, THOR disables the tools and asks the model to report what it finished and what remains.',
  resource:['Explore the agent loop','/blob/main/THOR/loop.py'],
 },
 {
  title:'Device Identification',topic:'Signal processing',repo:'Signal-Based-Device-Identification-for-Autonomous-Systems',
  stack:'Python · PyTorch · Residual networks',
  lead:'Can a model identify a USB device from its communication patterns?',
  body:'I recorded USB traffic from keyboards, mice, cameras and microphones using Wireshark and USBPcap. I extracted features from the signals, balanced the dataset and evaluated neural networks on the classification task.',
  focus:'The public prototype focuses on keyboards and mice. Its PyTorch classifier accepts live events or manually entered features, so I can test how changing one signal affects the prediction.',
  resource:['View model architecture','/blob/main/model/network.py'],
 },
 {
  title:'Twitter Support Agent',topic:'AI agents',repo:'twitter-support-agent',
  stack:'Retrieval · Intent classification · Evaluation',
  lead:'Which support requests can an AI agent handle on its own?',
  body:'I built an agent around historical Apple Support conversations. It classifies a new message, retrieves similar cases and drafts a reply grounded in the responses. It also explains when a person should take over.',
  focus:'I used 150 hand-labeled examples for evaluation and kept another 50 aside to test the final version. The evaluation separates reply quality from the decision to escalate a case.',
  resource:['Read the evaluation','/blob/main/REPORT.md'],
 },
 {
  title:'RAG Assistant',topic:'Generative AI',
  stack:'LangChain · Hugging Face · Vector embeddings',
  lead:'How can an assistant answer questions using a collection of documents?',
  body:'I built an interactive document assistant using LangChain and Hugging Face. It uses vector embeddings to find passages that match the meaning of a question, even when the wording differs.',
  focus:'The assistant gives the retrieved passages to the language model as context. This grounds the answer in the supplied documents and helps reduce unsupported claims.'
 }
]

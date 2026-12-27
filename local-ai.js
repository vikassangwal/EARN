// Dedicated module worker. No credentials or project metadata are passed in.
let generator
self.onmessage = async ({data}) => {
  try {
    if (!generator) {
      const {env, pipeline} = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js')
      env.allowLocalModels = false
      env.backends.onnx.wasm.numThreads = 1
      env.backends.onnx.wasm.proxy = false
      env.backends.onnx.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/'
      generator = await pipeline('text-generation','HuggingFaceTB/SmolLM2-135M-Instruct',{
        revision:'12fd25f77366fa6b3b4b768ec3050bf629380bac',
        device:'wasm',dtype:'q8',
        progress_callback(event) {
          if (event.status === 'progress' && event.file.endsWith('.onnx')) {
            self.postMessage({status:'Loading local model · '+Math.floor(event.progress)+'%'})
          }
        }
      })
    }
    self.postMessage({status:'Writing a text draft on this device…'})
    const result = await generator([
      {role:'system',content:'You write concise, useful English drafts. Deliver only the requested text. Never claim to have opened files or taken real-world actions.'},
      {role:'user',content:data.prompt}
    ],{max_new_tokens:384,do_sample:false,repetition_penalty:1.12})
    const answer = result[0].generated_text.at(-1)
    if (answer.role !== 'assistant' || !answer.content?.trim()) throw Error()
    self.postMessage({answer:answer.content})
  } catch {
    self.postMessage({error:'Local model unavailable. Check the connection, free space and browser memory, then try again.'})
  }
}

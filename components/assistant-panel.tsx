'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { ArrowRight, LoaderCircle, Sparkles, Wind, X } from 'lucide-react'
import { useState } from 'react'

type AssistantPanelProps = { open: boolean; onClose: () => void }
const suggestedQuestions = [
  'Is outdoor play a good idea today?',
  'How can I lower indoor particles?',
  'What does AQI actually mean?',
]

export function AssistantPanel({ open, onClose }: AssistantPanelProps) {
  const [input, setInput] = useState('')
  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
  })
  const isBusy = status === 'submitted' || status === 'streaming'

  if (!open) return null

  function submit(text: string) {
    const question = text.trim()
    if (!question || isBusy) return
    sendMessage({ text: question })
    setInput('')
  }

  return <section className="chat-panel" aria-label="CleanBreath air-quality assistant">
    <div className="chat-heading">
      <div className="quick-icon mint"><Sparkles size={17} /></div>
      <div><strong>Ask CleanBreath</strong><small>AI guide · Health information, not medical advice</small></div>
      <button className="icon-button" onClick={onClose} aria-label="Close assistant"><X size={17} /></button>
    </div>
    <div className="chat-transcript" aria-live="polite" aria-relevant="additions text">
      {messages.length === 0 && <div className="chat-message"><span className="helper-avatar"><Wind size={15} /></span><p>Ask about today&apos;s modelled air quality, practical indoor-air steps, or how an estimate is calculated. Please don&apos;t share identifying or private medical details.</p></div>}
      {messages.map((message) => <article className={`chat-message ${message.role === 'user' ? 'chat-user' : ''}`} key={message.id}>
        <span className="helper-avatar">{message.role === 'user' ? 'You' : <Wind size={15} />}</span>
        <p>{message.parts.map((part, index) => part.type === 'text' ? <span key={index}>{part.text}</span> : null)}</p>
      </article>)}
      {(status === 'submitted' || status === 'streaming') && <div className="chat-loading"><LoaderCircle size={15} className="spin" /> Finding grounded guidance…</div>}
      {error && <p className="chat-error" role="alert">The AI guide couldn&apos;t produce a reply just now. No answer was generated or saved. You can retry or use the source notes elsewhere on this page. For urgent symptoms, contact local emergency services.</p>}
    </div>
    {messages.length === 0 && <div className="suggested-prompts">{suggestedQuestions.map((question) => <button key={question} onClick={() => submit(question)} disabled={status !== 'ready'}>{question}</button>)}</div>}
    <form className="chat-input-row" onSubmit={(event) => { event.preventDefault(); submit(input) }}>
      <label className="sr-only" htmlFor="cleanbreath-question">Ask an air-quality question</label>
      <input id="cleanbreath-question" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key !== 'Enter') return; if (event.nativeEvent.isComposing || event.keyCode === 229) return; event.preventDefault(); submit(input) }} placeholder="Ask a question…" disabled={status !== 'ready'} maxLength={1000} />
      <button type="submit" aria-label="Send question" disabled={!input.trim() || status !== 'ready'}><ArrowRight size={17} /></button>
    </form>
    <p className="chat-privacy-note">Questions are sent to the AI service to generate a reply; this demo does not save chat history.</p>
  </section>
}

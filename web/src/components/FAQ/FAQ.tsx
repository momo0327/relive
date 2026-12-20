import { questions } from '../../data/faq'
import './FAQ.css'

export function FAQ() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="wrap">
      <h2 id="faq-title">Questions</h2>
      {questions.map(({ question, answer }, index) => (
        <details key={question} open={index === 0}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </section>
  )
}

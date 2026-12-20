import { steps } from '../../data/steps'
import { PhoneFrame } from '../PhoneFrame/PhoneFrame'
import './HowItWorks.css'

export function HowItWorks() {
  return (
    <section id="how" className="walkthrough wrap" aria-labelledby="how-title">
      {/* Hidden on screen; still names the section for screen readers. */}
      <h2 id="how-title" className="visually-hidden">
        How it works
      </h2>
      <ol className="step-rows">
        {steps.map(({ id, title, description, screens }, index) => (
          <li key={id} className="step-row">
            <div className="step-copy">
              {/* Set in Anton, the poster face on the event cards. */}
              <span className="step-number" aria-hidden="true">
                {index + 1}
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <div className="step-stage">
              {screens.map(({ src, alt }, i) => (
                <PhoneFrame key={i}>
                  {src ? (
                    <img src={`./${src}`} alt={alt} loading="lazy" decoding="async" />
                  ) : (
                    <div className="screen-placeholder" role="img" aria-label={alt} />
                  )}
                </PhoneFrame>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

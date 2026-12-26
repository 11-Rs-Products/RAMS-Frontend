import { useEffect, useState } from 'react'
import Dialog from '../ui/Dialog'
import { Icon } from '../ui/Icon'
import { accentsIn, fitting, hush, say, setVoice, useSpeaking, useVoice, useVoices } from '../speech'

const SAMPLE = 'Claims must be sent within 30 days of returning.'
const FEW = 6

/** Who reads answers aloud: accent, voice and pace. */
export default function VoiceDialog({ onClose }) {
  const voices = useVoices()
  const choice = useVoice()
  const speaking = useSpeaking()
  const [all, setAll] = useState(false)
  useEffect(() => hush, [])

  const accents = accentsIn(voices)
  const matching = fitting(voices, choice)
  const shown = all ? matching : matching.slice(0, FEW)
  const current = matching.find((item) => item.id === choice.id) ?? matching[0]
  const genders = [['', 'Any'], ['female', 'Female'], ['male', 'Male']].filter(([value]) => !value || fitting(voices, { accent: choice.accent, gender: value }).length)

  return (
    <Dialog title="Reading voice" onClose={onClose}>
      {!voices.some((item) => item.accent) ? <p>This device doesn’t offer any English voices.</p> : (
        <div className="voice">
          <label>
            <span>Accent</span>
            <select className="field" value={choice.accent} onChange={(event) => setVoice({ accent: event.target.value, id: '', gender: fitting(voices, { accent: event.target.value, gender: choice.gender }).length ? choice.gender : '' })}>
              <option value="">Any accent</option>
              {accents.map((accent) => <option key={accent}>{accent}</option>)}
            </select>
          </label>
          <fieldset className="choice">
            <legend>Voice</legend>
            {genders.map(([value, label]) => (
              <label key={value}><input type="radio" name="gender" checked={choice.gender === value} onChange={() => setVoice({ gender: value, id: '' })} /><span>{label}</span></label>
            ))}
          </fieldset>
          <ul className="voice-list">
            {shown.map((item) => (
              <li key={item.id}>
                <label>
                  <input type="radio" name="voice" checked={current === item} onChange={() => { setVoice({ id: item.id }); say(item.id, SAMPLE, item) }} />
                  <span className="voice-name">{item.name}</span>
                  <span className="voice-kind">{[item.accent, item.gender].filter(Boolean).join(', ')}{item.quality > 2 && ', natural'}</span>
                </label>
                <button type="button" className="icon-button" aria-label={speaking === item.id ? `Stop ${item.name}` : `Hear ${item.name}`} onClick={() => speaking === item.id ? hush() : say(item.id, SAMPLE, item)}>
                  <Icon name={speaking === item.id ? 'stop' : 'speak'} size={18} />
                </button>
              </li>
            ))}
          </ul>
          {matching.length > shown.length && <button type="button" className="text-button" onClick={() => setAll(true)}>Show {matching.length - shown.length} more</button>}
          <label className="voice-rate">
            <span>Pace</span>
            <input type="range" min="0.7" max="1.5" step="0.1" value={choice.rate} onChange={(event) => setVoice({ rate: Number(event.target.value) })} />
            <output>{choice.rate === 1 ? 'Normal' : `${choice.rate}×`}</output>
          </label>
          <p className="note">These voices come from your device, so the list differs between phones and computers.</p>
        </div>
      )}
    </Dialog>
  )
}

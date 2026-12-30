type Effect = 'shuffle' | 'draw' | 'lucky'
let context: AudioContext | undefined
const clips = new Map<Effect, Promise<AudioBuffer>>()
let muted = false

export function muteSounds(value: boolean) {
  muted = value
  if (value && context) {
    void context.close()
    context = undefined
  }
}

// Start the context on a user gesture so delayed reward sounds also work on mobile.
export async function playSound(effect: Effect) {
  if (muted || !window.AudioContext) return
  try {
    const audio = (context ??= new AudioContext())
    if (audio.state !== 'running') await audio.resume()
    if (!clips.has(effect)) {
      clips.set(
        effect,
        fetch('/' + effect + '.wav')
          .then((response) => response.arrayBuffer())
          .then((data) => audio.decodeAudioData(data)),
      )
    }
    const source = audio.createBufferSource()
    source.buffer = await clips.get(effect)!
    if (muted) return
    source.connect(audio.destination)
    source.start()
  } catch {
    // A blocked or missing sound should never interrupt a reading.
    clips.delete(effect)
  }
}

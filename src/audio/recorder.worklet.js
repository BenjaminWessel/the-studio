/* global AudioWorkletProcessor, registerProcessor, currentFrame, sampleRate */

/**
 * Copies raw microphone samples out of the audio thread. It also reports the level all the time.
 * Every block carries the audio clock's frame number, which is what keeps takes in time.
 */
const BLOCK = 4096

class Recorder extends AudioWorkletProcessor {
  constructor() {
    super()
    this.state = 'idle'
    this.startFrame = 0
    this.block = new Float32Array(BLOCK)
    this.filled = 0
    this.blockFrame = 0
    this.peak = 0
    this.sinceLevel = 0
    this.expected = -1
    this.resumed = false
    this.port.onmessage = ({ data }) => {
      if (data.type === 'start') {
        this.startFrame = data.atFrame ?? 0
        this.filled = 0
        this.state = 'on'
      } else if (data.type === 'pause' && this.state === 'on') {
        this.send()
        this.state = 'paused'
      } else if (data.type === 'resume' && this.state === 'paused') {
        this.state = 'on'
        this.resumed = true
      }
      else if (data.type === 'stop') {
        this.send()
        this.state = 'idle'
        this.port.postMessage({ type: 'done' })
      }
    }
  }

  send() {
    if (this.filled === 0) return
    const samples = this.block.slice(0, this.filled)
    this.port.postMessage({ type: 'audio', samples, frame: this.blockFrame, resumed: this.resumed }, [samples.buffer])
    this.resumed = false
    this.filled = 0
  }

  process(inputs) {
    const input = inputs[0]?.[0]
    const size = input?.length ?? 128
    if (this.expected >= 0 && currentFrame !== this.expected) {
      // Finish the block here, so every block is one unbroken stretch of time.
      this.send()
      this.port.postMessage({ type: 'gap', frames: currentFrame - this.expected })
    }
    this.expected = currentFrame + size

    for (let i = 0; i < size; i++) {
      // A missing input counts as silence, so everything after it still lands at the right time.
      const s = input ? input[i] : 0
      const loud = s < 0 ? -s : s
      if (loud > this.peak) this.peak = loud
      if (this.state === 'on' && currentFrame + i >= this.startFrame) {
        if (this.filled === 0) this.blockFrame = currentFrame + i
        this.block[this.filled++] = s
        if (this.filled === BLOCK) this.send()
      }
    }
    this.sinceLevel += size
    if (this.sinceLevel >= sampleRate / 20) {
      this.port.postMessage({ type: 'level', peak: this.peak })
      this.peak = 0
      this.sinceLevel = 0
    }
    return true
  }
}

registerProcessor('studio-recorder', Recorder)

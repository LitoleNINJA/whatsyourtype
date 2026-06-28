import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import './style.css'
import { initialState, transition, type GameEvent, type GameState } from './state'
import { createLoop, tick } from './loop'
import { mount, render, particles } from './render'
import { attachInput } from './input'

let state: GameState = initialState

const dispatch = (event: GameEvent): void => {
  state = transition(state, event)
}

mount(dispatch)
attachInput(dispatch, () => state)
render(state)

const loop = createLoop((dt) => {
  tick(state, dt, dispatch)
  render(state)
  particles.update(dt)
})
loop.start()

if (import.meta.env.DEV) {
  Object.defineProperty(window, 'wyt', {
    value: {
      dispatch,
      get state() {
        return state
      },
    },
  })
}

import {plan,inOrder} from './bench.js'
import {extraSeats} from './scenario.js'
self.onmessage = ({data:{g,kind,range,budget}}) => {
  const result = plan(g,kind,range,budget, progress => postMessage({progress}))
  postMessage({rows:inOrder(g,kind,range,result.picks), sensitivity:extraSeats(g,kind,range,result.picks)})
}

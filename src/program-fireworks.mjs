// Presentation only: a forward change in the confirmed PROGRAM counter.
export function shouldCelebrate(previous,current){
 return !!previous&&previous.enabled&&current.enabled&&previous.deckKey===current.deckKey&&previous.total===current.total&&Number.isInteger(current.index)&&current.index>=0&&current.index<current.total&&current.index>previous.index;
}

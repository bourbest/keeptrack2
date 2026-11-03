// Host globals shared/ relies on, present in browsers and in Node 17+ but declared by neither ES lib: shared/ sees no
// DOM nor Node types.

declare function structuredClone<T>(value: T): T

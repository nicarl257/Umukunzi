import { forwardRef } from 'react'

const Leaf = forwardRef(function Leaf({ zIndex, vellum, children }, ref) {
  return (
    <div className="leaf" ref={ref} style={{ zIndex }}>
      <div className={vellum ? 'face front vellum' : 'face front'}>{children}</div>
      <div className="face back" />
    </div>
  )
})

export default Leaf

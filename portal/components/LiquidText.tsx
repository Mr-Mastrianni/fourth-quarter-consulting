import { Fragment, type ElementType } from 'react'

/**
 * Block headline whose words pop in one by one and fill with rolling liquid or falling money,
 * matching the marketing site. Pass a new `key` to replay the animation.
 */
export function LiquidText({ text, fill = 'liquid', as: Tag = 'span', className = '' }: {
  text: string
  fill?: 'liquid' | 'money'
  as?: ElementType
  className?: string
}) {
  return (
    <Tag className={`split ${fill} ${className}`} aria-label={text}>
      {text.split(' ').map((w, i) => (
        <Fragment key={i}>
          <span className="w" style={{ ['--i' as string]: i }} aria-hidden="true"><span className="f">{w}</span></span>{' '}
        </Fragment>
      ))}
    </Tag>
  )
}

import { Fragment } from 'react'

function renderInlineTokens(text, isUser) {
  const tokenRegex = /(\*\*[^*]+\*\*|https?:\/\/[^\s<]+|_[^_\n]+_)/g
  const parts = []
  let lastIdx = 0
  let match

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIdx) {
      parts.push(text.slice(lastIdx, match.index))
    }
    const token = match[0]
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={`b-${match.index}`} className={isUser ? 'font-bold text-white' : 'font-semibold text-primary'}>
          {token.slice(2, -2)}
        </strong>
      )
    } else if (token.startsWith('_') && token.endsWith('_') && token.length > 2) {
      parts.push(
        <em key={`i-${match.index}`} className={isUser ? 'italic text-blue-100' : 'italic text-ink-muted'}>
          {token.slice(1, -1)}
        </em>
      )
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      const cleanUrl = token.replace(/[).,;:!?]+$/, '')
      const trailing = token.slice(cleanUrl.length)
      parts.push(
        <Fragment key={`u-${match.index}`}>
          <a
            href={cleanUrl}
            target="_blank"
            rel="noreferrer"
            className={
              isUser
                ? 'underline text-blue-100 hover:text-white break-all'
                : 'underline font-medium text-secondary hover:text-primary break-all'
            }
          >
            {cleanUrl}
          </a>
          {trailing}
        </Fragment>
      )
    } else {
      parts.push(token)
    }
    lastIdx = tokenRegex.lastIndex
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx))
  }
  return parts.map((node, idx) => <Fragment key={idx}>{node}</Fragment>)
}

/**
 * Safely renders structured assistant/user chat messages (bold, italic, bullets, numbered lists, URLs)
 * without exposing raw Markdown asterisks.
 */
export default function FormattedChatText({ text = '', isUser = false }) {
  const lines = String(text || '').split(/\r?\n/)

  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trimEnd()
        if (!line.trim()) {
          return <div key={idx} className="h-1" />
        }
        if (/^[-*]\s+/.test(line.trimStart())) {
          const itemText = line.trimStart().replace(/^[-*]\s+/, '')
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className={isUser ? 'text-blue-200 mt-0.5' : 'text-secondary mt-0.5'}>•</span>
              <span className="flex-1">{renderInlineTokens(itemText, isUser)}</span>
            </div>
          )
        }
        const numMatch = line.trimStart().match(/^(\d+\.)\s+(.*)$/)
        if (numMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className={isUser ? 'font-semibold text-blue-100' : 'font-semibold text-primary'}>
                {numMatch[1]}
              </span>
              <span className="flex-1">{renderInlineTokens(numMatch[2], isUser)}</span>
            </div>
          )
        }
        return <p key={idx}>{renderInlineTokens(line, isUser)}</p>
      })}
    </div>
  )
}

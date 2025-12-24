import React, { useEffect, useMemo, useRef, useState } from 'react'

type Subject = '语文' | '数学' | '英语' | '科学'

type Mistake = {
  id: string
  createdAt: string
  subject: Subject
  title: string
  questionText: string
  answerText: string
  analysisText: string
  tags: string[]
  imageDataUrl?: string
}

const STORAGE_KEY = 'cuotiben.mistakes.v1'

function uuid() {
  return `${Date.now()}_${Math.random().toString(16).slice(2)}`
}

function safeParseJson<T>(raw: string | null): T | null {
  if (!raw) return null
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

function downloadTextFile(filename: string, text: string) {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

const SUBJECTS: Subject[] = ['语文', '数学', '英语', '科学']

export default function App() {
  const [subjectFilter, setSubjectFilter] = useState<Subject | '全部'>('全部')
  const [query, setQuery] = useState('')

  const [subject, setSubject] = useState<Subject>('语文')
  const [title, setTitle] = useState('')
  const [questionText, setQuestionText] = useState('')
  const [answerText, setAnswerText] = useState('')
  const [analysisText, setAnalysisText] = useState('')
  const [tagsText, setTagsText] = useState('')
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined)

  const [activeMistakeId, setActiveMistakeId] = useState<string | null>(null)
  const [detailEditMode, setDetailEditMode] = useState(false)
  const [detailDraft, setDetailDraft] = useState<{
    subject: Subject
    title: string
    questionText: string
    answerText: string
    analysisText: string
    tagsText: string
  } | null>(null)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const importInputRef = useRef<HTMLInputElement | null>(null)

  const [mistakes, setMistakes] = useState<Mistake[]>(() => {
    const parsed = safeParseJson<Mistake[]>(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(parsed) ? parsed : []
  })

  const activeMistake = useMemo(
    () => mistakes.find((m) => m.id === activeMistakeId) ?? null,
    [mistakes, activeMistakeId],
  )

  useEffect(() => {
    if (!activeMistake) {
      setDetailEditMode(false)
      setDetailDraft(null)
      return
    }
    // 每次打开详情时，用当前数据初始化草稿
    setDetailEditMode(false)
    setDetailDraft({
      subject: activeMistake.subject,
      title: activeMistake.title,
      questionText: activeMistake.questionText,
      answerText: activeMistake.answerText,
      analysisText: activeMistake.analysisText,
      tagsText: activeMistake.tags.join(' '),
    })
  }, [activeMistakeId])

  useEffect(() => {
    if (!activeMistakeId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveMistakeId(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeMistakeId])

  function updateMistake(id: string, patch: Partial<Mistake>) {
    const next = mistakes.map((m) => (m.id === id ? { ...m, ...patch } : m))
    persist(next)
  }

  function saveDetailEdits() {
    if (!activeMistake || !detailDraft) return
    const nextTitle = detailDraft.title.trim()
    if (!nextTitle) {
      alert('标题不能为空')
      return
    }

    const tags = detailDraft.tagsText
      .split(/[，,\s]+/)
      .map((x) => x.trim())
      .filter(Boolean)

    updateMistake(activeMistake.id, {
      subject: detailDraft.subject,
      title: nextTitle,
      questionText: detailDraft.questionText.trim(),
      answerText: detailDraft.answerText.trim(),
      analysisText: detailDraft.analysisText.trim(),
      tags,
    })
    setDetailEditMode(false)
  }

  function persist(next: Mistake[]) {
    setMistakes(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  function resetForm() {
    setTitle('')
    setQuestionText('')
    setAnswerText('')
    setAnalysisText('')
    setTagsText('')
    setImageDataUrl(undefined)
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return mistakes
      .filter((m) => (subjectFilter === '全部' ? true : m.subject === subjectFilter))
      .filter((m) => {
        if (!q) return true
        const hay = [m.title, m.questionText, m.answerText, m.analysisText, m.tags.join(' ')]
          .join('\n')
          .toLowerCase()
        return hay.includes(q)
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }, [mistakes, subjectFilter, query])

  const tabs = useMemo(() => ['全部' as const, ...SUBJECTS], [])

  function addMistake() {
    const t = title.trim()
    if (!t) {
      alert('请填写标题（例如：分数应用题第3题）')
      return
    }

    const tags = tagsText
      .split(/[,，\s]+/)
      .map((x) => x.trim())
      .filter(Boolean)

    const m: Mistake = {
      id: uuid(),
      createdAt: new Date().toISOString(),
      subject,
      title: t,
      questionText: questionText.trim(),
      answerText: answerText.trim(),
      analysisText: analysisText.trim(),
      tags,
      imageDataUrl,
    }

    persist([m, ...mistakes])
    resetForm()
  }

  function removeMistake(id: string) {
    if (!confirm('确定删除这条错题吗？')) return
    persist(mistakes.filter((m) => m.id !== id))
  }

  async function onPickImage(file: File) {
    // 为了简单：把图片转成 dataURL 存入 localStorage（图片太大可能超出浏览器存储限制）
    // 后续可升级为 IndexedDB。
    const reader = new FileReader()
    const dataUrl = await new Promise<string>((resolve, reject) => {
      reader.onerror = () => reject(new Error('读取图片失败'))
      reader.onload = () => resolve(String(reader.result))
      reader.readAsDataURL(file)
    })
    setImageDataUrl(dataUrl)
  }

  function exportBackup() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      mistakes,
    }
    const filename = `错题本备份_${new Date().toISOString().slice(0, 10)}.json`
    downloadTextFile(filename, JSON.stringify(payload, null, 2))
  }

  async function importBackup(file: File) {
    const text = await file.text()
    const parsed = safeParseJson<any>(text)
    const incoming: Mistake[] = Array.isArray(parsed?.mistakes) ? parsed.mistakes : []

    if (!incoming.length) {
      alert('导入失败：文件内容不包含 mistakes 数组')
      return
    }

    // 合并：以 id 去重，保留本地优先
    const byId = new Map<string, Mistake>()
    for (const m of incoming) byId.set(m.id, m)
    for (const m of mistakes) byId.set(m.id, m)

    const merged = Array.from(byId.values())
    persist(merged)
    alert(`导入完成，共合并 ${merged.length} 条错题`) 
  }

  return (
    <div className="container">
      <div className="card">
        <div className="header">
          <div>
            <div className="h1">错题收藏</div>
            <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              支持：分类（语文/数学/英语/科学）、手动录入、拍照/上传图片、导入导出备份（本地存储）
            </div>
          </div>
          <div className="row" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button className="btn" onClick={exportBackup} title="导出 JSON 备份">
              导出备份
            </button>
            <button
              className="btn"
              onClick={() => importInputRef.current?.click()}
              title="导入备份 JSON"
            >
              导入备份
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void importBackup(f)
              }}
            />
          </div>
        </div>

        <div style={{ padding: '14px 20px 0' }}>
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              {tabs.map((t) => (
                <button
                  key={t}
                  className={`btn ${subjectFilter === t ? 'btnPrimary' : ''}`}
                  onClick={() => {
                    setSubjectFilter(t)
                    setSubject(t === '全部' ? '语文' : (t as Subject))
                  }}
                  title={`查看${t}错题`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索标题/内容/标签"
                style={{ maxWidth: 320 }}
              />
            </div>
          </div>
        </div>

        <div className="grid">
          <div className="field">
            <label>科目</label>
            <select value={subject} onChange={(e) => setSubject(e.target.value as Subject)}>
              {SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label>标题（必填）</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：分数应用题 第3题" />
          </div>

          <div className="field">
            <label>题目内容</label>
            <textarea value={questionText} onChange={(e) => setQuestionText(e.target.value)} placeholder="把题目粘贴/输入到这里" />
          </div>

          <div className="field">
            <label>你的答案</label>
            <textarea value={answerText} onChange={(e) => setAnswerText(e.target.value)} placeholder="你当时的答案/过程" />
          </div>

          <div className="field">
            <label>解析/正确做法</label>
            <textarea value={analysisText} onChange={(e) => setAnalysisText(e.target.value)} placeholder="总结错因 + 正确方法" />
          </div>

          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>标签（可选，用空格或逗号分隔）</label>
            <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="例如：计算粗心, 分数, 应用题" />
          </div>

          <div className="field" style={{ gridColumn: '1 / -1' }}>
            <label>拍照/上传图片（可选）</label>
            <div className="row" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <button className="btn" onClick={() => fileInputRef.current?.click()}>
                选择图片/拍照
              </button>
              <span className="muted" style={{ fontSize: 13 }}>
                提示：手机端会出现“拍照/相册”选择；电脑端可上传图片。
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) void onPickImage(f)
                }}
              />
            </div>
            {imageDataUrl ? (
              <div style={{ marginTop: 10 }}>
                <img className="thumb" src={imageDataUrl} alt="题目图片" />
                <div style={{ marginTop: 8 }}>
                  <button className="btn" onClick={() => setImageDataUrl(undefined)}>
                    移除图片
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="row" style={{ gridColumn: '1 / -1', justifyContent: 'flex-end' }}>
            <button className="btn" onClick={resetForm}>
              清空
            </button>
            <button className="btn btnPrimary" onClick={addMistake}>
              保存错题
            </button>
          </div>
        </div>

        <div style={{ padding: '10px 20px 14px' }}>
          <div className="row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <div className="kv">
              <span className="badge">共 {mistakes.length} 条</span>
              <span className="badge">显示 {filtered.length} 条</span>
              <span className="badge">当前：{subjectFilter}</span>
            </div>
            <div />
          </div>
        </div>

        <ul className="list">
          {filtered.map((m) => (
            <li
              key={m.id}
              className="item"
              role="button"
              tabIndex={0}
              onClick={() => setActiveMistakeId(m.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setActiveMistakeId(m.id)
              }}
              style={{ cursor: 'pointer' }}
              title="点击查看详情"
            >
              <div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="badge">{m.subject}</span>
                  <strong>{m.title}</strong>
                  <span className="muted" style={{ fontSize: 12 }}>
                    {new Date(m.createdAt).toLocaleString()}
                  </span>
                </div>
                {m.tags.length ? (
                  <div className="muted" style={{ marginTop: 6, fontSize: 13 }}>
                    标签：{m.tags.join(' / ')}
                  </div>
                ) : null}
                {m.questionText ? (
                  <div style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>{m.questionText}</div>
                ) : null}
                {m.imageDataUrl ? (
                  <div style={{ marginTop: 10 }}>
                    <img className="thumb" src={m.imageDataUrl} alt="题目图片" />
                  </div>
                ) : null}
              </div>
              <div className="row" style={{ alignItems: 'start', justifyContent: 'flex-end' }}>
                <button
                  className="btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    removeMistake(m.id)
                  }}
                >
                  删除
                </button>
              </div>
            </li>
          ))}
          {!filtered.length ? (
            <li className="item">
              <div className="muted">暂无错题。先在上面录入并点击“保存错题”。</div>
            </li>
          ) : null}
        </ul>

        {activeMistake ? (
          <div
            className="modalOverlay"
            role="presentation"
            onClick={() => {
              setActiveMistakeId(null)
              setDetailEditMode(false)
            }}
          >
            <div
              className="modal"
              role="dialog"
              aria-modal="true"
              aria-label="错题详情"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modalHeader">
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="badge">{activeMistake.subject}</span>
                    <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: '-0.01em' }}>
                      {activeMistake.title}
                    </div>
                  </div>
                  <div className="muted" style={{ marginTop: 6, fontSize: 13 }}>
                    创建时间：{new Date(activeMistake.createdAt).toLocaleString()}
                  </div>
                </div>
                <div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  {!detailEditMode ? (
                    <button className="btn" onClick={() => setDetailEditMode(true)}>
                      编辑
                    </button>
                  ) : (
                    <>
                      <button className="btn btnPrimary" onClick={saveDetailEdits}>
                        保存
                      </button>
                      <button
                        className="btn"
                        onClick={() => {
                          setDetailEditMode(false)
                          if (activeMistake) {
                            setDetailDraft({
                              subject: activeMistake.subject,
                              title: activeMistake.title,
                              questionText: activeMistake.questionText,
                              answerText: activeMistake.answerText,
                              analysisText: activeMistake.analysisText,
                              tagsText: activeMistake.tags.join(' '),
                            })
                          }
                        }}
                      >
                        取消
                      </button>
                    </>
                  )}

                  <button
                    className="btn"
                    onClick={() => {
                      setActiveMistakeId(null)
                      setDetailEditMode(false)
                    }}
                  >
                    关闭
                  </button>
                </div>
              </div>

              <div className="modalBody">
                {detailEditMode && detailDraft ? (
                  <div className="modalGrid" style={{ marginBottom: 14 }}>
                    <div className="modalSection">
                      <div className="modalTitle">科目</div>
                      <select
                        value={detailDraft.subject}
                        onChange={(e) =>
                          setDetailDraft((d) => (d ? { ...d, subject: e.target.value as Subject } : d))
                        }
                      >
                        {SUBJECTS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="modalSection">
                      <div className="modalTitle">标题</div>
                      <input
                        value={detailDraft.title}
                        onChange={(e) =>
                          setDetailDraft((d) => (d ? { ...d, title: e.target.value } : d))
                        }
                      />
                    </div>
                    <div className="modalSection" style={{ gridColumn: '1 / -1' }}>
                      <div className="modalTitle">标签（空格/逗号分隔）</div>
                      <input
                        value={detailDraft.tagsText}
                        onChange={(e) =>
                          setDetailDraft((d) => (d ? { ...d, tagsText: e.target.value } : d))
                        }
                        placeholder="例如：分数 计算粗心"
                      />
                    </div>
                  </div>
                ) : activeMistake.tags.length ? (
                  <div style={{ marginBottom: 14 }}>
                    <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>
                      标签
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      {activeMistake.tags.map((t) => (
                        <span key={t} className="badge">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {activeMistake.imageDataUrl ? (
                  <div style={{ marginBottom: 16 }}>
                    <div className="muted" style={{ fontSize: 13, marginBottom: 6 }}>
                      图片
                    </div>
                    <img className="modalImage" src={activeMistake.imageDataUrl} alt="题目图片" />
                  </div>
                ) : null}

                <div className="modalGrid">
                  <div className="modalSection">
                    <div className="modalTitle">题目内容</div>
                    {detailEditMode && detailDraft ? (
                      <textarea
                        value={detailDraft.questionText}
                        onChange={(e) =>
                          setDetailDraft((d) => (d ? { ...d, questionText: e.target.value } : d))
                        }
                      />
                    ) : (
                      <div className="modalText">{activeMistake.questionText || '（空）'}</div>
                    )}
                  </div>

                  <div className="modalSection">
                    <div className="modalTitle">你的答案</div>
                    {detailEditMode && detailDraft ? (
                      <textarea
                        value={detailDraft.answerText}
                        onChange={(e) =>
                          setDetailDraft((d) => (d ? { ...d, answerText: e.target.value } : d))
                        }
                      />
                    ) : (
                      <div className="modalText">{activeMistake.answerText || '（空）'}</div>
                    )}
                  </div>

                  <div className="modalSection" style={{ gridColumn: '1 / -1' }}>
                    <div className="modalTitle">解析 / 正确做法</div>
                    {detailEditMode && detailDraft ? (
                      <textarea
                        value={detailDraft.analysisText}
                        onChange={(e) =>
                          setDetailDraft((d) => (d ? { ...d, analysisText: e.target.value } : d))
                        }
                      />
                    ) : (
                      <div className="modalText">{activeMistake.analysisText || '（空）'}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="muted" style={{ marginTop: 14, fontSize: 13, lineHeight: 1.6 }}>
        <div>注意：当前版本把数据与图片存到浏览器 localStorage，清理浏览器数据会丢失。</div>
        <div>建议：经常点“导出备份”保存到文件，用来备份/换设备导入。</div>
      </div>
    </div>
  )
}

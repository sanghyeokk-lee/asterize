function modelOf(saved, list = []) {
  if (saved && (!list.length || list.some((m) => m.id === saved))) return saved;
  return (list.find((m) => /sol/.test(m.id)) || list[0])?.id || 'gpt-6.2-sol';
}

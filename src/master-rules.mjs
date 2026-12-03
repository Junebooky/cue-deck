// Stable, versioned production policy. Writer-specific formatting is not a master rule.
export const MASTER_RULES_VERSION='1.0.0';
export const MASTER_RULES=Object.freeze([
 {id:'source-integrity',rule:'원본 문장, 순서, ID와 서식을 보존한다. 원문을 창작하거나 교정하지 않는다. 송출 문구는 원본 문자 범위를 참조한다.'},
 {id:'ask-patterns',rule:'가사·드라마·NAR·시간 장소의 작성 패턴을 먼저 질문한다. 작가마다 양식이 다르므로 굵기, 색상, NAR 위 문장을 고정 의미로 추정하지 않는다. 실제 원문 예시를 제시하고 반복되는 패턴은 한 번만 질문한다.'},
 {id:'classification',rule:'원본 전체를 lyric, dialogue, nar, place, direction, heading, blank 또는 review로 분류한다. 불확실한 경우 review로 남긴다.'},
 {id:'reader-black',rule:'드라마와 NAR은 운영자 대본에 보존하고 방향키 순서에서 BLACK을 유지한다. 임의로 생략하거나 번호가 있는 가사 큐를 추가하지 않는다.'},
 {id:'place',rule:'시간·장소는 독립 송출 큐이며 자동 음성 트리거를 사용하지 않는다.'},
 {id:'direction-heading',rule:'무대 지시는 운영자 참고, 넘버와 장면은 구조 정보다. 괄호 문장을 무조건 무대 지시로 판단하지 않는다.'},
 {id:'line-count',rule:'가사는 관객 화면 기준 기본 2줄, 필요한 경우 1줄 또는 3줄을 검수 대상으로 제안한다. 원문의 단어·순서를 보존한다.'},
 {id:'voices',rule:'가창하는 배우 한 명이면 중앙 단일 자막, 서로 다른 가사를 동시에 가창하면 최대 3열. 동일 가사 동시 가창은 확인된 경우 한 번만 표시한다. 빈 가창 열은 독립 배우로 표시하지 않는다.'},
 {id:'alignment',rule:'표의 행·열과 빈 셀을 보존한다. 좌우 배치만으로 동시 가창을 확정하지 않는다. 가창 관계 또는 PDF 읽기 순서가 불명확하면 검수 대상으로 표시한다.'},
 {id:'omission',rule:'쉼표·마침표 및 의성어 등은 기존 승인된 정리 규칙 또는 명시적 사용자 승인에 따라서만 송출에서 제외한다. 원본에는 모두 남긴다.'},
 {id:'offline',rule:'AI는 제작 단계에서만 제안한다. 실제 공연은 검증된 Cue Deck JSON과 수동 방향키 송출을 사용한다. 자동 활성화 및 실시간 LLM 송출 금지.'}
].map(Object.freeze));
export const ANALYSIS_KINDS=Object.freeze(['lyric','dialogue','nar','place','direction','heading','blank','review']);
export const QUESTION_OPTIONS=Object.freeze(['lyric','dialogue','nar','place','direction','heading','review']);

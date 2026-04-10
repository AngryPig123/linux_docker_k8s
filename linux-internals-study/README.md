# Linux 내부 구조 학습 문서

이 폴더는 "리눅스를 사용할 줄 아는 수준"을 넘어서, 왜 그렇게 동작하는지와 시스템이 어떤 구조로 설계되어 있는지를 이해하기 위한 학습 문서 모음이다.

구성:

- `01-내부-구조-아키텍처.md`
- `02-핵심-동작-흐름.md`
- `03-성능-이슈-발생-지점.md`
- `04-확장성-한계점.md`
- `05-실무-설계-고려사항.md`
- `06-커널-OS-네트워크-연결.md`

추천 읽는 순서:

1. 내부 구조를 먼저 본다.
2. 그 다음 실제 동작 흐름을 따라간다.
3. 이후 성능과 확장성 문제를 본다.
4. 마지막으로 실무 설계와 관련 개념 연결까지 정리한다.

이 문서의 목표:

- 리눅스 시스템을 "명령어 집합"이 아니라 "계층 구조를 가진 운영체제"로 이해한다.
- 커널, 프로세스, 메모리, 파일시스템, 네트워크를 하나의 흐름으로 연결해서 본다.
- 실무에서 장애 분석, 성능 튜닝, 시스템 설계에 필요한 관점을 익힌다.

주의:

- 설명은 초보자도 따라올 수 있도록 쉽게 풀었지만, 내용 수준은 실무와 커널 관점까지 확장했다.
- 예시는 이해를 돕기 위한 단순화된 모델이다. 실제 커널 구현은 더 복잡하다.

기본 참고 자료:

- Linux Kernel Documentation: https://docs.kernel.org/
- man pages project: https://www.kernel.org/doc/man-pages/
- Brendan Gregg, *Systems Performance, 2nd Edition*
- Robert Love, *Linux Kernel Development*
- Daniel P. Bovet, Marco Cesati, *Understanding the Linux Kernel*
- W. Richard Stevens, Stephen A. Rago, *Advanced Programming in the UNIX Environment*
- Michael Kerrisk, *The Linux Programming Interface*

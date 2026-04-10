# 리눅스 내부 구조 실습형 교재

이 문서는 "리눅스를 사용할 줄 아는 사람"을 "리눅스 시스템을 이해하고 실무에서 문제를 분석할 수 있는 사람"으로 끌어올리는 실습형 교재다. 목표는 단순 명령어 암기가 아니라, 프로세스, 메모리, 파일시스템, 네트워크, 컨테이너, cgroup, namespace, overlayfs 같은 핵심 구조를 손으로 확인하고 설명할 수 있게 만드는 것이다.

이 교재를 끝까지 따라가면 다음 수준을 목표로 한다.

- 리눅스 프로세스/스레드/메모리/파일시스템/네트워크를 구조적으로 설명할 수 있다.
- `ps`, `top`, `ss`, `ip`, `strace`, `lsof`, `vmstat`, `iostat`, `pidstat`, `perf` 같은 도구를 실무적으로 사용할 수 있다.
- 장애가 났을 때 "애플리케이션 문제인지", "운영체제 자원 문제인지", "컨테이너 격리/cgroup 문제인지"를 구분하는 기본 능력을 가진다.
- Docker가 리눅스 위에서 어떤 원리로 동작하는지 설명할 수 있다.
- 컨테이너 실무에서 자주 겪는 CPU throttling, memory limit, OOM kill, overlayfs 성능, namespace 격리 문제를 이해한다.

## 학습 방식

이 교재는 다음 방식으로 읽는다.

1. 개념을 짧게 이해한다.
2. 반드시 실습한다.
3. 실습 결과를 해석한다.
4. 실무 연결 포인트를 확인한다.

읽기만 하면 체감이 약하다. 반드시 명령을 직접 실행하고 결과를 눈으로 확인해야 한다.

## 권장 실습 환경

가장 좋은 환경:

- 리눅스 VM 1대
- Docker 설치
- root 또는 sudo 가능

이 문서의 실습 명령은 Rocky Linux 9 기준으로 정리한다.

도구 설치 권장:

```bash
sudo dnf install -y epel-release
sudo dnf install -y procps-ng iproute net-tools strace lsof sysstat perf psmisc python3 curl util-linux
```

Docker가 없다면 먼저 설치:

```bash
sudo dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
sudo dnf install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker $USER
newgrp docker
```

Rocky Linux 9에서는 패키지 이름이 Debian/Ubuntu 계열과 다르다. 예를 들어 `procps`는 `procps-ng`, `iproute2`는 `iproute`, `linux-tools-*` 계열은 `perf`로 대응한다.

실습 중 자주 사용할 기본 도구:

- `ps`
- `top` / `htop`
- `vmstat`
- `iostat`
- `pidstat`
- `free`
- `ss`
- `ip`
- `strace`
- `lsof`
- `cat /proc/...`
- `sudo dmesg`
- `docker`

## 교재 구성

1. 프로세스와 실행 흐름
2. 시스템 콜과 사용자 공간/커널 공간
3. 메모리와 페이지 캐시
4. 파일시스템과 디스크 I/O
5. 네트워크와 소켓
6. 성능 분석 기본 루틴
7. Docker의 리눅스 기반 원리
8. Docker 심화: namespace, cgroup, overlayfs, 네트워크
9. 컨테이너 장애 분석 실습
10. 실무 체크리스트

---

# 1. 프로세스와 실행 흐름

## 핵심 개념

리눅스는 프로그램을 "프로세스"라는 실행 단위로 관리한다.

- 프로그램: 디스크에 저장된 실행 파일
- 프로세스: 메모리에 올라와 실행 중인 프로그램
- 스레드: 프로세스 내부 실행 흐름

가장 중요한 흐름은 다음이다.

1. 셸이 명령을 받는다.
2. `fork()`로 자식 프로세스를 만든다.
3. `execve()`로 자식 프로세스를 새 프로그램 이미지로 바꾼다.
4. 스케줄러가 CPU를 배정한다.

이 흐름은 모든 리눅스 실무의 시작점이다.

## 실습 1-1. 현재 실행 중인 프로세스 보기

```bash
ps -ef | head
ps aux | head
pstree -p
```

관찰 포인트:

- PID는 프로세스 식별자다.
- PPID는 부모 프로세스 식별자다.
- 셸에서 실행한 프로그램이 어떤 부모를 갖는지 본다.
- `systemd` 또는 `init`이 루트 부모 역할을 하는 것을 본다.

실무 연결:

- 장애가 난 프로세스의 부모/자식 관계를 알아야 재시작 전략과 supervisor 구조를 이해할 수 있다.

## 실습 1-2. `sleep` 프로세스 직접 만들기

터미널 A:

```bash
sleep 300
```

터미널 B:

```bash
ps -ef | grep sleep
pstree -p | grep sleep
```

확인할 것:

- `sleep`의 부모가 현재 셸인지 본다.
- PID를 외운 다음 `/proc/<PID>`를 탐색한다.

```bash
PID=<sleep_pid>
ls /proc/$PID
cat /proc/$PID/status
cat /proc/$PID/cmdline | tr '\0' ' '
cat /proc/$PID/environ | tr '\0' '\n' | head
```

배워야 하는 것:

- `/proc`은 실제 디스크 파일이 아니라 커널이 제공하는 가상 파일시스템이다.
- 프로세스 상태, 메모리, 파일 디스크립터, 환경변수, 명령줄 정보를 노출한다.

## 실습 1-3. 포그라운드와 백그라운드

```bash
sleep 1000 &
jobs
ps -ef | grep sleep
fg
```

의미:

- 셸은 job control 기능을 통해 프로세스를 관리한다.
- 실무에서는 systemd, supervisor, Docker runtime이 더 큰 범위에서 비슷한 역할을 수행한다.

## 실습 1-4. 프로세스 생성 흐름 추적

```bash
strace -f -o /tmp/trace_ls.txt ls /tmp
grep -E "fork|clone|execve|openat|read|write" /tmp/trace_ls.txt | head -n 30
```

확인 포인트:

- `execve()`가 실행 파일 로딩의 핵심이다.
- `openat()`과 `write()`가 실제로 얼마나 자주 나오는지 본다.
- "명령 하나"가 사실 여러 시스템 콜로 이루어진다는 점을 확인한다.

실무 연결:

- 애플리케이션이 느릴 때 시스템 콜 패턴을 보면 병목의 윤곽을 잡을 수 있다.

## 연습 문제

1. `sleep 100`을 띄우고 `/proc/<PID>/status`에서 `State`, `PPid`, `Threads`를 읽어라.
2. `ls`, `cat`, `echo`를 `strace`로 추적하고 어떤 시스템 콜이 공통으로 나타나는지 비교하라.
3. `bash`가 `fork+exec` 모델을 어떻게 사용하는지 말로 설명해라.

---

# 2. 시스템 콜과 사용자 공간/커널 공간

## 핵심 개념

사용자 프로그램은 디스크, 메모리, 네트워크 장치를 직접 다루지 않는다. 반드시 시스템 콜을 통해 커널에 요청한다.

대표 시스템 콜:

- 파일: `open`, `read`, `write`, `close`
- 프로세스: `fork`, `execve`, `wait4`
- 메모리: `mmap`, `brk`, `munmap`
- 네트워크: `socket`, `bind`, `listen`, `accept`, `connect`

## 실습 2-1. 파일 읽기 시스템 콜 보기

```bash
echo "hello linux" > /tmp/hello.txt
strace -o /tmp/trace_cat.txt cat /tmp/hello.txt
grep -E "openat|read|write|close" /tmp/trace_cat.txt
```

배워야 하는 것:

- `cat`은 파일을 직접 읽는 것이 아니라 시스템 콜을 통해 커널에게 요청한다.
- 표준 출력도 결국 `write()`다.

## 실습 2-2. 네트워크 시스템 콜 보기

한 터미널:

```bash
python3 -m http.server 8000
```

다른 터미널:

```bash
strace -f -o /tmp/http_trace.txt curl http://127.0.0.1:8000
grep -E "socket|connect|sendto|recvfrom|read|write" /tmp/http_trace.txt | head -n 40
```

의미:

- HTTP도 결국 소켓 시스템 콜 위에서 동작한다.

## 실습 2-3. 열린 파일 디스크립터 보기

```bash
python3 -m http.server 8000 &
PID=$!
lsof -p $PID | head -n 30
ls -l /proc/$PID/fd
kill $PID
```

배워야 하는 것:

- 프로세스는 파일뿐 아니라 소켓, 파이프, 터미널도 파일 디스크립터로 관리한다.
- "모든 것이 파일처럼 다뤄진다"는 말을 체감할 수 있다.

실무 연결:

- 파일 디스크립터 누수는 서버 장애의 흔한 원인이다.
- `too many open files`는 운영체제 자원 문제와 직접 연결된다.

## 연습 문제

1. `curl`을 `strace`로 추적해서 `socket`, `connect`, `read`, `write` 흐름을 정리해라.
2. 실행 중인 프로세스 하나를 골라 `/proc/<PID>/fd`와 `lsof` 결과를 비교해라.

---

# 3. 메모리와 페이지 캐시

## 핵심 개념

리눅스는 가상 메모리 기반으로 동작한다.

- 각 프로세스는 독립 주소 공간을 가진다.
- 메모리는 페이지 단위로 관리된다.
- 파일 I/O는 페이지 캐시의 영향을 크게 받는다.
- 메모리 부족 시 reclaim과 swap이 발생할 수 있다.

## 실습 3-1. 메모리 상태 보기

```bash
free -h
vmstat 1 5
cat /proc/meminfo | head -n 30
```

해석 포인트:

- `free`만 보고 메모리가 "남는다/없다"를 단순 판단하면 안 된다.
- Linux는 남는 메모리를 캐시로 적극 활용한다.
- `buff/cache`는 낭비가 아니라 성능 최적화 자원이다.

## 실습 3-2. 페이지 캐시 체감

큰 파일 생성:

```bash
dd if=/dev/zero of=/tmp/bigfile bs=1M count=512 status=progress
```

첫 번째 읽기:

```bash
time cat /tmp/bigfile > /dev/null
```

두 번째 읽기:

```bash
time cat /tmp/bigfile > /dev/null
```

보통 두 번째 읽기가 더 빠를 수 있다. 이유는 페이지 캐시 때문이다.

가능하면 root로 캐시 드롭 후 다시 테스트:

```bash
sync
echo 3 | sudo tee /proc/sys/vm/drop_caches
time cat /tmp/bigfile > /dev/null
```

주의:

- 운영 환경에서 함부로 캐시를 드롭하지 말 것.
- 이 명령은 실습용이다.

## 실습 3-3. 프로세스 메모리 구조 보기

```bash
python3 -c "import time; x='a'*100000000; time.sleep(300)" &
PID=$!
cat /proc/$PID/maps | head -n 40
cat /proc/$PID/status | grep -E "VmSize|VmRSS|Threads"
pmap -x $PID | head -n 30
kill $PID
```

배워야 하는 것:

- 가상 메모리 맵은 매우 여러 영역으로 나뉜다.
- `VmSize`와 `VmRSS`는 다르다.
- 할당했다고 해서 전부 RAM에 올라오는 것은 아니다.

## 실습 3-4. OOM 방향 이해

메모리를 과하게 쓰는 프로세스를 하나 띄워 본다.

```bash
python3 - <<'PY'
import time
arr = []
while True:
    arr.append('x' * 10_000_000)
    time.sleep(0.1)
PY
```

동시에 다른 터미널에서:

```bash
free -h
vmstat 1
sudo dmesg | tail -n 50
```

관찰 포인트:

- 메모리가 부족해지면 reclaim 또는 OOM killer가 동작할 수 있다.
- 실습 환경이 불안정해질 수 있으니 VM에서 하라.

실무 연결:

- 컨테이너 환경에서 OOM은 매우 흔하다.
- 단순 애플리케이션 버그처럼 보이지만 사실은 cgroup limit 초과일 수 있다.

## 연습 문제

1. 페이지 캐시가 파일 읽기 속도에 미치는 영향을 자기 말로 설명해라.
2. `VmRSS`, `VmSize`의 차이를 설명해라.
3. 메모리 부족 시 커널이 무엇을 시도하는지 순서대로 적어라.

---

# 4. 파일시스템과 디스크 I/O

## 핵심 개념

리눅스 파일 I/O는 다음 계층을 거친다.

1. 애플리케이션
2. 시스템 콜
3. VFS
4. 파일시스템(ext4, xfs 등)
5. 블록 계층
6. 디바이스 드라이버
7. 저장장치

## 실습 4-1. 마운트와 파일시스템 확인

```bash
mount | head -n 30
df -Th
lsblk
```

확인 포인트:

- 루트 파일시스템 종류를 본다.
- 어떤 장치가 어디에 마운트됐는지 확인한다.

## 실습 4-2. inode 보기

```bash
echo "inode test" > /tmp/inode_test.txt
ls -li /tmp/inode_test.txt
stat /tmp/inode_test.txt
```

배워야 하는 것:

- inode 번호가 존재한다.
- 파일 이름과 inode는 같은 개념이 아니다.

하드 링크 실습:

```bash
ln /tmp/inode_test.txt /tmp/inode_test_link.txt
ls -li /tmp/inode_test.txt /tmp/inode_test_link.txt
```

관찰 포인트:

- inode 번호가 동일하다.
- 하나의 실제 파일을 두 이름이 가리키고 있다.

## 실습 4-3. 디스크 I/O 측정

```bash
iostat -xz 1 5
dd if=/dev/zero of=/tmp/io_test.bin bs=1M count=1024 oflag=direct status=progress
iostat -xz 1 5
```

해석 포인트:

- `util`, `await`, `r/s`, `w/s`를 본다.
- `await`가 높으면 지연이 큰 것이다.

## 실습 4-4. fsync 비용 체감

Python 예제:

```bash
python3 - <<'PY'
import os, time
path='/tmp/fsync_test.txt'
start=time.time()
with open(path,'w') as f:
    for i in range(1000):
        f.write('hello\n')
        f.flush()
        os.fsync(f.fileno())
print('elapsed=', time.time()-start)
PY
```

다음은 fsync 없이 비교:

```bash
python3 - <<'PY'
import time
path='/tmp/no_fsync_test.txt'
start=time.time()
with open(path,'w') as f:
    for i in range(1000):
        f.write('hello\n')
print('elapsed=', time.time()-start)
PY
```

배워야 하는 것:

- 내구성을 높이는 동작은 비싸다.
- 결제/로그/DB 설계에서 이 차이는 매우 중요하다.

## 연습 문제

1. VFS가 왜 필요한지 설명해라.
2. inode와 파일 이름의 차이를 설명해라.
3. `fsync()`를 남발하면 왜 성능이 나빠지는지 적어라.

---

# 5. 네트워크와 소켓

## 핵심 개념

네트워크는 소켓 API를 통해 보이지만, 실제 내부에서는 커널 TCP/IP 스택이 거의 모든 저수준 처리를 맡는다.

## 실습 5-1. 인터페이스와 라우팅 보기

```bash
ip addr
ip route
ss -tulpen
```

배워야 하는 것:

- 네트워크 인터페이스가 무엇인지
- 기본 라우트가 어디로 가는지
- 어떤 포트에서 어떤 프로세스가 듣고 있는지

## 실습 5-2. 로컬 TCP 서버 열기

터미널 A:

```bash
python3 -m http.server 8080
```

터미널 B:

```bash
ss -ltnp | grep 8080
curl http://127.0.0.1:8080
```

관찰 포인트:

- LISTEN 소켓을 확인한다.
- 연결 후 ESTABLISHED 상태를 본다.

```bash
ss -tanp | grep 8080
```

## 실습 5-3. 패킷 없이도 소켓 상태 보기

```bash
cat /proc/net/tcp | head
```

의미:

- 소켓 상태도 커널 자료구조에서 온다.
- `ss`는 이 정보를 더 읽기 좋게 보여 주는 도구다.

## 실습 5-4. 간단한 포트 점유 분석

```bash
sudo lsof -iTCP -sTCP:LISTEN -P -n | head -n 30
```

실무 연결:

- 어떤 프로세스가 포트를 점유 중인지 파악할 때 필수다.
- 컨테이너 포트 충돌 분석에도 사용된다.

## 실습 5-5. 연결 수 관찰

간단한 부하:

```bash
for i in $(seq 1 50); do curl -s http://127.0.0.1:8080 > /dev/null & done
wait
ss -tan | grep 8080
```

배워야 하는 것:

- 짧은 연결이 많이 생기면 커널 레벨 연결 상태가 계속 변한다.
- 실제 운영에서는 TIME_WAIT, backlog, socket buffer도 중요해진다.

## 연습 문제

1. `LISTEN`, `ESTABLISHED`, `TIME_WAIT`의 차이를 설명해라.
2. `ss -ltnp`와 `lsof -i`의 용도를 비교해라.

---

# 6. 성능 분석 기본 루틴

## 핵심 개념

리눅스 성능 분석은 감으로 하면 안 된다. 최소한 아래 순서대로 본다.

1. CPU
2. run queue / context switch
3. 메모리
4. 디스크
5. 네트워크
6. 애플리케이션 내부 병목

## 실습 6-1. CPU와 run queue 보기

```bash
uptime
vmstat 1 5
mpstat -P ALL 1 3
pidstat -u 1 5
```

해석 포인트:

- load average는 "기다리는 일"도 포함할 수 있다.
- CPU idle이 낮은지, iowait가 높은지 구분한다.
- `r` 값(run queue)이 높으면 CPU 경쟁 또는 대기 태스크가 많을 수 있다.

## 실습 6-2. 디스크 병목 보기

```bash
iostat -xz 1 5
pidstat -d 1 5
```

해석 포인트:

- 특정 PID가 많은 I/O를 내는지 확인한다.
- 디스크 전체 지연과 프로세스별 I/O를 같이 본다.

## 실습 6-3. 메모리 압박 보기

```bash
vmstat 1 5
sar -r 1 5
sar -B 1 5
```

관찰 포인트:

- page in/out, fault, scan 계열 지표를 본다.

## 실습 6-4. 네트워크 상태 보기

```bash
sar -n DEV 1 5
sar -n TCP,ETCP 1 5
ss -s
```

실무 연결:

- retransmission 증가, drops, backlog 문제는 네트워크 병목 징후다.

## 실습 6-5. 시스템 콜 기반 병목 보기

```bash
strace -c ls /usr > /dev/null
```

또는:

```bash
strace -c curl http://127.0.0.1:8080 > /dev/null
```

의미:

- 어떤 시스템 콜에 시간이 많이 들어가는지 본다.

## 연습 문제

1. CPU 문제와 I/O wait 문제를 어떻게 구분할지 설명해라.
2. load average가 높은데 CPU 사용률이 낮을 수 있는 이유를 적어라.
3. `strace -c`가 언제 유용한지 설명해라.

---

# 7. Docker의 리눅스 기반 원리

이 장부터는 Docker를 심화해서 다룬다. 실무에서 Docker를 제대로 쓰려면 "컨테이너는 가벼운 VM"이라는 잘못된 이해를 버려야 한다.

컨테이너는 별도 커널을 가지지 않는다. 같은 호스트 리눅스 커널을 공유한다. Docker는 새로운 운영체제를 만드는 것이 아니라, 리눅스 커널 기능을 조합해 격리된 실행 환경을 제공한다.

핵심 구성 요소:

- namespaces: 무엇을 볼 수 있는지 분리
- cgroups: 얼마나 쓸 수 있는지 제한
- overlayfs: 이미지 레이어와 컨테이너 writable layer
- capabilities/seccomp: 어떤 권한을 갖는지 제한
- veth/bridge/iptables: 네트워크 연결

이 다섯 가지를 이해하지 못하면 Docker 문제를 제대로 디버깅할 수 없다.

## 7.1 namespace

namespace는 "보이는 세계"를 분리한다.

주요 종류:

- PID namespace: 프로세스 번호 공간 분리
- NET namespace: 네트워크 인터페이스, 라우팅 테이블 분리
- MNT namespace: 마운트 뷰 분리
- UTS namespace: hostname 분리
- IPC namespace: IPC 자원 분리
- USER namespace: 사용자 ID 매핑 분리

실무 의미:

- 컨테이너 안에서는 PID 1이 보이지만, 호스트에서는 다른 PID로 보인다.
- 컨테이너마다 `eth0`, 라우팅 정보, `/proc` 뷰가 다르게 보일 수 있다.

## 7.2 cgroup

cgroup은 자원 사용을 제한하고 기록한다.

핵심 대상:

- CPU
- 메모리
- blkio / io
- pids

실무 의미:

- 컨테이너 메모리 limit를 넘으면 OOM kill 당할 수 있다.
- CPU limit가 있으면 throttling으로 응답이 튈 수 있다.
- PID limit가 너무 낮으면 프로세스 생성 실패가 날 수 있다.

## 7.3 overlayfs

Docker 이미지와 컨테이너 파일시스템은 일반적으로 레이어 구조다.

- read-only image layers
- top writable layer

overlayfs는 이 레이어를 하나처럼 보이게 한다.

실무 의미:

- 작은 파일이 많고 쓰기가 잦으면 성능 비용이 생길 수 있다.
- copy-up 동작 때문에 예상보다 I/O가 비싸질 수 있다.
- 대량 데이터는 컨테이너 레이어보다 volume bind mount가 더 적합한 경우가 많다.

## 7.4 Docker 네트워크

보통 Docker는 다음 구조를 쓴다.

- 컨테이너 내부 `eth0`
- 호스트와 연결된 `veth` pair
- Linux bridge
- NAT / iptables rules

실무 의미:

- 포트 매핑은 커널 네트워크와 NAT 규칙을 통해 구현된다.
- 성능 문제나 연결 문제는 애플리케이션보다 아래 계층에서 발생할 수 있다.

---

# 8. Docker 심화 실습

## 실습 8-1. 컨테이너 PID 관찰

```bash
docker run -d --name pid-demo nginx
docker exec pid-demo ps -ef
docker inspect --format '{{.State.Pid}}' pid-demo
HOST_PID=$(docker inspect --format '{{.State.Pid}}' pid-demo)
ps -fp $HOST_PID
```

해석:

- 컨테이너 안에서는 보이는 PID와 호스트에서 보이는 PID가 다르다.
- 이것이 PID namespace다.

더 깊게 보기:

```bash
sudo ls -l /proc/$HOST_PID/ns
docker exec pid-demo ls -l /proc/1/ns
```

## 실습 8-2. 네트워크 namespace와 veth 구조 보기

```bash
docker run -d --name net-demo nginx
docker inspect net-demo | grep -i ipaddress
ip addr
docker exec net-demo ip addr
docker exec net-demo ip route
```

가능하면 호스트 쪽 veth 식별:

```bash
sudo ip link
```

배워야 하는 것:

- 컨테이너 내부에는 자체 네트워크 스택 뷰가 있다.
- 하지만 실제로는 호스트 커널 위의 network namespace와 veth로 구현된다.

## 실습 8-3. cgroup 메모리 제한

```bash
docker run --rm -m 128m --name mem-demo python:3.11-slim python - <<'PY'
arr=[]
while True:
    arr.append('x'*10_000_000)
PY
```

다른 터미널에서:

```bash
docker ps -a
docker inspect mem-demo 2>/dev/null | grep -i oom
sudo dmesg | tail -n 50
```

실무 해석:

- 컨테이너 내부 애플리케이션은 단순 크래시처럼 보여도 실제 원인은 cgroup memory limit 초과일 수 있다.
- Kubernetes에서는 이것이 `OOMKilled`로 자주 드러난다.

## 실습 8-4. CPU limit와 throttling

```bash
docker run --rm --cpus="0.5" python:3.11-slim python - <<'PY'
while True:
    pass
PY
```

다른 터미널:

```bash
docker stats
```

가능하면 cgroup 파일 확인:

```bash
CID=$(docker ps -q | head -n1)
docker inspect $CID | grep -i cgroup
```

배워야 하는 것:

- CPU limit는 "반 코어만 쓴다"는 직관적 표현 뒤에 CFS quota 기반 throttling이 숨어 있다.
- 애플리케이션은 느려졌는데 호스트 CPU는 남아 있는 이상한 현상을 볼 수 있다.

실무 포인트:

- 컨테이너에 과도하게 낮은 CPU limit를 걸면 평균 CPU 사용률은 낮아도 p95/p99 latency가 튈 수 있다.

## 실습 8-5. overlayfs 특성 체감

기본 이미지 레이어 안의 파일을 수정하는 경우와 bind mount를 사용할 때를 비교해 본다.

컨테이너 레이어 쓰기:

```bash
docker run --rm alpine sh -c "dd if=/dev/zero of=/bigfile bs=1M count=256"
```

bind mount 쓰기:

```bash
mkdir -p /tmp/docker-bind-test
docker run --rm -v /tmp/docker-bind-test:/data alpine sh -c "dd if=/dev/zero of=/data/bigfile bs=1M count=256"
```

실무 해석:

- 대량 데이터 쓰기는 컨테이너 writable layer보다 volume/bind mount가 더 적절한 경우가 많다.
- overlayfs는 배포 효율에 강하지만, 모든 데이터 경로에 최적은 아니다.

## 실습 8-6. 컨테이너 포트 매핑 확인

```bash
docker run -d --name web-demo -p 8088:80 nginx
ss -ltnp | grep 8088
curl http://127.0.0.1:8088
docker exec web-demo ss -ltn
```

배워야 하는 것:

- 호스트 포트와 컨테이너 포트는 NAT/포트 포워딩 구조로 연결된다.
- "컨테이너가 직접 호스트 포트를 소유한다"는 식으로 생각하면 안 된다.

## 연습 문제

1. Docker가 VM과 다른 이유를 커널 관점에서 설명해라.
2. namespace와 cgroup의 차이를 설명해라.
3. overlayfs가 왜 대량 쓰기 워크로드에 불리할 수 있는지 설명해라.
4. 컨테이너 OOM이 애플리케이션 메모리 버그와 어떻게 구분되는지 설명해라.

---

# 9. 컨테이너 장애 분석 실습

이 장은 실무형이다. 증상을 보고 운영체제 관점에서 원인을 좁혀 가는 연습을 한다.

## 시나리오 1. 컨테이너가 이유 없이 죽는다

확인 순서:

1. `docker ps -a`
2. `docker inspect <container>`
3. `docker logs <container>`
4. `sudo dmesg | tail`
5. cgroup memory limit 확인

자주 나오는 원인:

- OOM kill
- entrypoint 에러
- 잘못된 권한
- PID 1 프로세스 종료

## 시나리오 2. 컨테이너는 살아 있는데 느리다

확인 순서:

1. `docker stats`
2. 호스트 `top`, `vmstat`, `iostat`
3. `ss -s`
4. 애플리케이션 내부 스레드/큐 확인
5. CPU quota와 memory limit 확인

가능한 원인:

- CPU throttling
- 메모리 reclaim
- 디스크 지연
- overlayfs 쓰기 비용
- 네트워크 backlog

## 시나리오 3. 포트는 열었는데 접속이 안 된다

확인 순서:

1. `docker ps`
2. `docker port <container>`
3. `ss -ltnp`
4. 컨테이너 내부에서 `ss -ltn`
5. `ip addr`, `ip route`

가능한 원인:

- 애플리케이션이 `127.0.0.1`에만 바인드
- 포트 매핑 누락
- 방화벽 / iptables
- 컨테이너 내부 프로세스 미기동

## 시나리오 4. 빌드는 빠른데 런타임 I/O가 느리다

의심 포인트:

- overlayfs copy-up
- 작은 파일 다량 생성
- writable layer 과사용
- bind mount/volume 전략 부재

실무 결론:

- 이미지 레이어는 배포용
- 지속 데이터/대량 I/O는 volume 또는 외부 스토리지 고려

---

# 10. 실무 체크리스트

## 프로세스/메모리

- 프로세스 구조를 설명할 수 있는가
- `/proc/<PID>`를 읽을 수 있는가
- `VmRSS`, `VmSize`, thread 수를 볼 수 있는가
- OOM 흔적을 `dmesg`에서 찾을 수 있는가

## 파일/디스크

- 어떤 파일시스템인지 확인할 수 있는가
- inode와 파일 이름 차이를 설명할 수 있는가
- `iostat`에서 지연을 읽을 수 있는가
- `fsync`와 writeback 차이를 이해하는가

## 네트워크

- `ip addr`, `ip route`, `ss -ltnp`를 읽을 수 있는가
- LISTEN/ESTABLISHED/TIME_WAIT를 설명할 수 있는가
- 포트 충돌과 바인딩 문제를 분석할 수 있는가

## Docker 심화

- 컨테이너가 호스트 커널을 공유한다는 점을 설명할 수 있는가
- namespace와 cgroup 차이를 설명할 수 있는가
- 메모리 limit, CPU quota가 어떤 문제를 만드는지 설명할 수 있는가
- overlayfs와 volume의 차이를 설명할 수 있는가
- Docker 포트 매핑이 리눅스 네트워크 위에서 어떻게 구현되는지 설명할 수 있는가

---

# 11. 실무 수준으로 올라가기 위한 추가 과제

## 과제 A. 웹 서버 1개 분석

1. `nginx` 또는 `python3 -m http.server` 실행
2. `ps`, `lsof`, `ss`, `strace`로 상태 분석
3. 요청 100건을 보내고 연결 상태 관찰
4. CPU/메모리/소켓 상태를 정리

제출 기준:

- 어떤 시스템 콜이 핵심인지
- 어떤 포트를 여는지
- 어떤 프로세스/소켓/파일이 관여하는지

## 과제 B. 컨테이너 1개 완전 해부

1. `docker run -d nginx`
2. PID namespace 확인
3. network namespace 확인
4. cgroup 제한 추가 후 자원 변화 관찰
5. overlayfs와 bind mount 비교

제출 기준:

- 컨테이너를 커널 기능 조합으로 설명할 것
- VM과의 차이를 설명할 것
- 실무에서 왜 자원 제한이 중요하고 위험한지 설명할 것

## 과제 C. 장애 리포트 작성

다음 가상 장애를 보고 운영체제 관점에서 분석하라.

- "컨테이너가 간헐적으로 죽는다"
- "컨테이너는 살아 있으나 응답이 5초씩 튄다"
- "호스트 CPU는 남는데 애플리케이션은 느리다"
- "대량 업로드 시 디스크가 갑자기 느려진다"

리포트에는 아래를 포함:

- 의심 가능한 리눅스 계층
- 확인 명령어
- 기대 결과
- 원인 후보
- 완화 방안

---

# 12. 권장 참고 자료

공식 문서:

- Linux Kernel Documentation: https://docs.kernel.org/
- man pages: https://www.kernel.org/doc/man-pages/
- Docker Docs: https://docs.docker.com/
- kernel cgroup v2 docs: https://docs.kernel.org/admin-guide/cgroup-v2.html
- overlayfs docs: https://docs.kernel.org/filesystems/overlayfs.html
- network namespaces docs: `man 7 network_namespaces`
- pid namespaces docs: `man 7 pid_namespaces`

추천 도서:

- Michael Kerrisk, *The Linux Programming Interface*
- Brendan Gregg, *Systems Performance, 2nd Edition*
- Robert Love, *Linux Kernel Development*
- W. Richard Stevens, *UNIX Network Programming, Volume 1*
- Nigel Poulton, *Docker Deep Dive*
- Liz Rice, *Container Security*

---

# 13. 마무리

실무에서 리눅스를 잘 다룬다는 것은 "명령어를 많이 안다"가 아니다. 시스템이 왜 그렇게 움직이는지 설명할 수 있고, 문제가 발생했을 때 어느 계층을 먼저 의심해야 하는지 아는 것이다.

특히 Docker를 많이 쓰는 환경에서는 리눅스 이해가 곧 운영 능력이다. 컨테이너는 마법이 아니라 리눅스 커널 기능의 조합이다. 이 교재의 실습을 직접 수행하면서 각 계층을 확인하면, 컨테이너 환경에서도 훨씬 단단하게 문제를 풀 수 있다.

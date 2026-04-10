# Kubernetes 실습형 교재

이 문서는 "도커는 어느 정도 이해했지만 Kubernetes는 처음이거나 막 시작하는 사람"을 위한 실습형 교재다. 목표는 `kubectl` 명령을 외우는 것이 아니라, Kubernetes가 왜 필요한지, 어떤 객체를 통해 원하는 상태를 유지하는지, 장애가 났을 때 어디를 봐야 하는지를 몸으로 익히는 것이다.

이 교재를 끝까지 따라가면 다음 수준을 목표로 한다.

- 단일 Rocky Linux 9 VM 위에 학습용 Kubernetes 환경을 직접 올릴 수 있다.
- Pod, Deployment, Service, Ingress, ConfigMap, Secret, Volume을 설명하고 직접 생성할 수 있다.
- 애플리케이션 배포와 업데이트, 롤백, 스케일링 흐름을 이해할 수 있다.
- `kubectl get`, `describe`, `logs`, `exec`, `events`를 통해 기본 장애 분석을 할 수 있다.
- "컨테이너 실행"과 "클러스터가 원하는 상태 유지"의 차이를 설명할 수 있다.

## 학습 방식

이 교재는 다음 순서로 진행한다.

1. 개념을 짧게 이해한다.
2. 바로 실습한다.
3. 결과를 관찰한다.
4. 실무 관점으로 연결한다.

중요한 원칙은 두 가지다.

- 모든 리소스는 가능하면 YAML로도 만들어 본다.
- 출력 결과는 그냥 지나가지 말고 `STATUS`, `READY`, `RESTARTS`, `AGE`, `events`를 읽는다.

## 쿠버네티스 초보 용어 사전

처음 Kubernetes를 공부할 때 가장 어려운 지점은 기능보다 용어다. 초반에는 아래 단어를 먼저 정확히 잡는 것이 중요하다.

- 클러스터: Kubernetes가 관리하는 전체 환경
- 노드: 클러스터를 구성하는 한 대의 서버 또는 VM
- 리소스: Kubernetes가 관리할 수 있는 대상 종류. 예: Pod, Deployment, Service
- 오브젝트: 리소스 종류로 실제 생성된 대상 하나
- 매니페스트: 리소스를 만들기 위해 작성하는 YAML 파일
- 컨트롤러: 원하는 상태를 유지하려고 계속 감시하고 맞추는 구성요소
- 네임스페이스: 리소스를 논리적으로 구분하는 작업 공간
- 라벨: 리소스에 붙이는 검색용 표식
- 셀렉터: 특정 라벨을 가진 리소스를 선택하는 조건

아주 단순하게 정리하면 다음과 같다.

- `Pod`, `Deployment`, `Service`는 리소스 종류다.
- `web`, `nginx-deploy`, `nginx-svc`는 실제 오브젝트 이름이다.
- 그 오브젝트를 만들기 위해 적는 파일이 YAML 매니페스트다.

예를 들어 아래 YAML이 있다고 하자.

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: my-nginx
spec:
  containers:
  - name: nginx
    image: nginx:1.27
```

이 YAML을 초보자 기준으로 해석하면 다음과 같다.

- `apiVersion`: 어떤 Kubernetes API 규칙을 사용할지
- `kind`: 어떤 종류의 리소스를 만들지
- `metadata`: 이름, 라벨 같은 기본 정보
- `spec`: 내가 원하는 상태

그리고 실제로 리소스를 만든 뒤 다시 조회하면 `status`가 보일 수 있다.

- `status`: 시스템이 실제로 관찰한 현재 상태

즉 Kubernetes YAML은 초보자 기준으로 아래처럼 기억하면 된다.

- `spec`은 내가 적는 부분
- `status`는 시스템이 채우는 부분

## `kubectl` 명령 읽는 법

처음에는 `kubectl` 명령이 길어 보여도 대부분 아래 형태다.

```bash
kubectl [동작] [리소스종류] [이름] [옵션]
```

예:

```bash
kubectl get pods
kubectl describe pod web
kubectl logs web
kubectl apply -f deploy.yaml
```

이 뜻은 각각 다음과 같다.

- `get`: 목록 또는 상태를 본다
- `describe`: 상세 상태와 이벤트를 본다
- `logs`: 컨테이너 로그를 본다
- `apply -f`: YAML 파일 기준으로 생성 또는 수정한다

초반에는 아래 네 가지를 반복해서 쓰게 된다.

- `kubectl get ...`
- `kubectl describe ...`
- `kubectl logs ...`
- `kubectl apply -f ...`

## 초보자가 가장 먼저 알아야 할 개념 연결

Docker를 이미 조금 알고 있다면 아래 대응으로 보면 이해가 쉽다.

- Docker image: 컨테이너 실행에 필요한 이미지
- Docker container: 실행된 컨테이너
- Kubernetes Pod: 컨테이너를 담고 실행하는 기본 단위
- Kubernetes Deployment: Pod를 원하는 개수만큼 계속 유지하는 상위 관리 단위
- Kubernetes Service: Pod들이 바뀌어도 안정적으로 접근하기 위한 고정된 이름과 주소

즉 Kubernetes는 "컨테이너를 어떻게 띄우나"보다 "띄운 상태를 어떻게 계속 유지하나"에 더 집중한 시스템이다.

## 권장 실습 환경

현재 실습 환경 기준:

- Windows 위 VM
- Rocky Linux 9
- 디스크 50GB
- 메모리 8GB
- vCPU 4개

이 정도면 단일 노드 학습용 Kubernetes로 충분하다. 학습 목적이라면 설치 난이도와 운영 부담이 낮은 `k3s`를 먼저 권장한다. 이유는 다음과 같다.

- 단일 VM에서 빠르게 시작할 수 있다.
- Kubernetes 핵심 객체와 `kubectl` 사용법은 그대로 학습할 수 있다.
- etcd, control plane 구성 난이도에 막히지 않고 애플리케이션 관점 학습에 집중할 수 있다.

나중에 구조를 더 깊게 보고 싶으면 `kubeadm` 기반 단일 노드 또는 멀티 노드로 확장하면 된다.

## 사전 준비

Rocky Linux 9에서 기본 도구 설치:

```bash
sudo dnf install -y curl tar git vim bash-completion jq
```

기존 Docker가 있다면 그대로 둬도 되지만, 초반 Kubernetes 학습은 런타임 세부보다 오브젝트와 상태 관리 이해가 더 중요하다.

`k3s` 설치:

```bash
curl -sfL https://get.k3s.io | sh -
```

서비스 확인:

```bash
sudo systemctl status k3s
sudo kubectl get nodes
```

일반 사용자에서도 `kubectl`을 편하게 쓰고 싶다면:

```bash
mkdir -p ~/.kube
sudo cp /etc/rancher/k3s/k3s.yaml ~/.kube/config
sudo chown $USER:$USER ~/.kube/config
export KUBECONFIG=~/.kube/config
echo 'export KUBECONFIG=~/.kube/config' >> ~/.bashrc
echo 'source <(kubectl completion bash)' >> ~/.bashrc
source ~/.bashrc
```

첫 확인:

```bash
kubectl get nodes -o wide
kubectl get pods -A
```

확인 포인트:

- 노드가 `Ready` 상태인지 본다.
- `kube-system` 네임스페이스에 여러 Pod가 떠 있는지 본다.
- "내가 아무 것도 안 띄웠는데도 시스템 Pod가 존재한다"는 사실이 중요하다.

## 교재 구성

0. 쿠버네티스 초보 용어와 명령 읽는 법
1. Kubernetes를 왜 쓰는가
2. 클러스터와 오브젝트 감각 익히기
3. Pod 직접 다루기
4. Deployment로 원하는 상태 유지하기
5. Service로 네트워크 연결하기
6. Ingress로 외부 진입점 만들기
7. ConfigMap과 Secret
8. Volume과 PersistentVolume
9. Job과 CronJob
10. 리소스 제한과 스케줄링 감각
11. 장애 분석 루틴
12. 미니 프로젝트

---

# 1. Kubernetes를 왜 쓰는가

## 핵심 개념

Docker는 컨테이너를 실행하는 기술이다. Kubernetes는 "어떤 컨테이너를 몇 개, 어떤 설정으로, 어떤 상태로 계속 유지할 것인지"를 선언하고 맞춰 가는 시스템이다.

비교하면 다음과 같다.

- Docker: 컨테이너를 띄운다.
- Kubernetes: 컨테이너 묶음을 원하는 상태로 유지한다.

중요한 차이:

- 프로세스 하나를 띄우는 것이 목표가 아니다.
- 장애가 나도 다시 살아나야 한다.
- 수동 실행보다 선언한 상태가 기준이다.
- 개별 서버보다 클러스터 단위로 생각한다.

초보자 관점 핵심:

- Docker는 "실행"에 가깝다.
- Kubernetes는 "유지"와 "복구"에 가깝다.
- Kubernetes에서는 개별 컨테이너보다 Pod, Deployment, Service를 더 자주 본다.

## 실습 1-1. 현재 클러스터 구성 보기

```bash
kubectl cluster-info
kubectl get nodes
kubectl get namespaces
kubectl get pods -A
```

명령 해석:

- `kubectl cluster-info`: 클러스터 제어면 정보와 주요 엔드포인트를 본다.
- `kubectl get nodes`: 노드 목록을 본다.
- `kubectl get namespaces`: 네임스페이스 목록을 본다.
- `kubectl get pods -A`: 모든 네임스페이스의 Pod를 본다.

관찰 포인트:

- 클러스터에는 사용자 앱 외에도 시스템 컴포넌트가 있다.
- 네임스페이스는 리소스를 논리적으로 구분하는 단위다.
- Pod는 이미 여러 개 떠 있다.

## 실무 연결

실무에서는 "서버에 접속해서 수동으로 프로세스를 띄우는 방식"보다 "선언한 상태를 클러스터가 맞추는 방식"이 운영과 복구에 훨씬 유리하다.

## 연습 문제

1. `kubectl get pods -A -o wide`로 각 Pod가 어느 노드에 떠 있는지 확인하라.
2. `kube-system` 네임스페이스에 어떤 이름의 Pod들이 있는지 적고, 대략 어떤 역할일지 추측하라.

## 초보자가 여기서 헷갈리는 포인트

- "나는 아무 것도 배포하지 않았는데 왜 Pod가 있지?"라는 의문이 자연스럽다. Kubernetes 자체가 동작하기 위해 필요한 시스템 Pod들이다.
- `-A`는 `--all-namespaces`와 같은 뜻이다.
- `namespace`는 리눅스 네임스페이스와 이름은 같지만 여기서는 "논리적 구분 공간"으로 먼저 이해하면 된다.

---

# 2. 클러스터와 오브젝트 감각 익히기

## 핵심 개념

초반에 반드시 익혀야 할 오브젝트:

- Pod: 컨테이너 실행 단위
- Deployment: Pod 복제본과 업데이트 관리
- Service: Pod 집합에 대한 고정된 접근 지점
- ConfigMap: 일반 설정 데이터
- Secret: 민감 정보
- Ingress: HTTP/HTTPS 진입점
- Volume/PV/PVC: 저장소 연결

또 하나 중요한 개념:

- `spec`: 내가 원하는 상태
- `status`: 현재 실제 상태

Kubernetes는 `spec`을 보고 `status`를 맞추려 한다.

여기서 초보자가 자주 헷갈리는 표현을 다시 정리하면 다음과 같다.

- API: Kubernetes와 대화하는 규칙
- API 리소스: Kubernetes가 관리할 수 있는 대상 종류
- 오브젝트: 그 리소스 종류로 실제 만들어진 것

예를 들면:

- `Pod`는 리소스 종류다.
- `web`는 실제 Pod 오브젝트 이름이다.

즉 아래 명령은:

```bash
kubectl get pods
```

"Pod라는 종류의 오브젝트 목록을 보여 달라"는 뜻이다.

## 초보자용 `kubectl api-resources` 설명

`kubectl api-resources`는 "쿠버네티스가 어떤 종류의 대상을 관리할 수 있는지"를 보여 주는 명령이다.

예를 들어 출력에 아래 항목이 보이면:

- `pods`
- `deployments`
- `services`
- `configmaps`
- `secrets`

이건 각각 이런 종류를 다룰 수 있다는 뜻이다.

- `pods`: 컨테이너 실행 단위
- `deployments`: Pod 복제와 업데이트 관리
- `services`: Pod 집합에 대한 고정 접근 지점
- `configmaps`: 일반 설정 데이터
- `secrets`: 민감 정보

출력 컬럼은 초보자 기준으로 아래만 보면 충분하다.

- `NAME`: CLI에서 자주 쓰는 리소스 이름
- `SHORTNAMES`: 줄여 쓰는 이름
- `APIVERSION`: 어떤 API 버전인지
- `NAMESPACED`: 네임스페이스 소속인지
- `KIND`: YAML의 `kind`에 적는 이름

예를 들어:

- CLI에서는 `kubectl get deployments`
- YAML에서는 `kind: Deployment`

처럼 쓴다.

## 초보자용 `kubectl explain` 설명

`kubectl explain`은 "이 리소스가 어떤 구조로 되어 있는지"를 보여 주는 내장 설명서다.

쉽게 보면:

- `kubectl api-resources`: 어떤 종류가 있는지 본다
- `kubectl explain`: 그 종류의 구조를 본다

즉:

- `api-resources`는 목차
- `explain`은 상세 페이지

처럼 생각하면 된다.

## 실습 2-1. 리소스 YAML 살펴보기

```bash
kubectl get node $(kubectl get nodes -o name | head -n 1 | cut -d/ -f2) -o yaml
```

명령 해석:

- `kubectl get node ... -o yaml`: 노드 정보를 YAML 형태로 자세히 본다.

관찰 포인트:

- YAML 안에는 `metadata`, `spec`, `status`가 반복적으로 등장한다.
- 사람이 선언한 영역과 시스템이 기록한 현재 상태 영역이 나뉜다.
- `metadata.name`은 객체 이름이고 `kind`는 객체 종류다.

## 실습 2-2. API 리소스 목록 보기

```bash
kubectl api-resources
kubectl explain pod
kubectl explain deployment.spec
```

명령 해석:

- `kubectl api-resources`: 사용할 수 있는 리소스 종류 목록을 본다.
- `kubectl explain pod`: Pod 리소스 전체 구조 설명을 본다.
- `kubectl explain deployment.spec`: Deployment 안의 `spec` 필드 구조를 본다.

배워야 하는 점:

- Kubernetes는 "명령어 세트"가 아니라 다양한 리소스 타입을 다루는 API 시스템이다.
- `kubectl explain`은 학습할 때 매우 강력하다.
- `api-resources`는 무엇을 다루는지, `explain`은 어떻게 생겼는지를 알려 준다.

## 실습 2-3. 네임스페이스 감각 익히기

```bash
kubectl get namespaces
kubectl get pods -A
kubectl get pods -n kube-system
```

명령 해석:

- `kubectl get namespaces`: 네임스페이스 목록을 본다.
- `kubectl get pods -A`: 모든 네임스페이스의 Pod를 본다.
- `kubectl get pods -n kube-system`: `kube-system` 안의 Pod만 본다.

초보자 기준 설명:

- 네임스페이스는 폴더와 비슷한 논리 구분 단위다.
- 같은 이름의 리소스라도 네임스페이스가 다르면 공존할 수 있다.
- `default`는 기본 작업 공간이다.

## 연습 문제

1. `kubectl explain service.spec.ports`를 읽고 어떤 필드가 있는지 정리하라.
2. `kubectl api-resources | grep -E 'deploy|pod|svc|ingress'`로 핵심 리소스를 다시 확인하라.
3. `kubectl api-resources` 출력에서 `NAMESPACED`가 `true`인 것과 `false`인 것의 차이를 정리하라.

## 초보자가 여기서 헷갈리는 포인트

- `pods`와 `Pod`가 왜 다른지 헷갈릴 수 있다. 전자는 CLI에서 보는 리소스 이름, 후자는 YAML의 `kind`다.
- `spec`과 `status`가 비슷해 보여도 역할이 완전히 다르다. `spec`은 내가 원하는 상태, `status`는 실제 상태다.
- 모든 리소스가 네임스페이스 소속은 아니다. `Node`는 클러스터 전체 범위다.

---

# 3. Pod 직접 다루기

## 핵심 개념

Pod는 Kubernetes의 최소 배포 단위다. 보통 "컨테이너 하나를 담은 Pod"를 가장 많이 본다. 중요한 점은 컨테이너가 아니라 Pod가 스케줄링 단위라는 것이다.

## 실습 3-1. 첫 Pod 만들기

```bash
kubectl run web --image=nginx:1.27 --port=80
kubectl get pods -o wide
kubectl describe pod web
```

명령 해석:

- `kubectl run web ...`: `web`라는 이름의 Pod를 빠르게 만든다.
- `kubectl get pods -o wide`: Pod 목록과 추가 정보(IP, 노드)를 본다.
- `kubectl describe pod web`: `web` Pod의 상세 상태와 이벤트를 본다.

관찰 포인트:

- `ContainerCreating`에서 `Running`으로 바뀌는 흐름을 본다.
- Pod IP가 할당되는지 본다.
- `Events` 영역을 읽는다.

## 실습 3-2. Pod 안으로 들어가기

```bash
kubectl exec -it web -- /bin/sh
```

Pod 내부에서:

```sh
hostname
ip addr
ls /usr/share/nginx/html
exit
```

명령 해석:

- `kubectl exec -it web -- /bin/sh`: `web` Pod 안에서 셸을 연다.

배워야 하는 점:

- Pod 안에서 보이는 네트워크와 파일시스템은 호스트와 다르다.
- 하지만 완전히 분리된 VM은 아니다. 컨테이너 격리와 오케스트레이션이 결합된 형태다.

## 실습 3-3. 로그 보기와 삭제

```bash
kubectl logs web
kubectl delete pod web
kubectl get pods
```

명령 해석:

- `kubectl logs web`: `web` Pod 로그를 본다.
- `kubectl delete pod web`: `web` Pod를 삭제한다.
- `kubectl get pods`: 삭제 후 상태를 다시 본다.

중요:

- Pod만 단독 생성하면 삭제 후 자동 복구되지 않는다.
- "유지하고 싶은 상태"는 Deployment 같은 상위 컨트롤러로 관리해야 한다.

## 연습 문제

1. `kubectl run`으로 `busybox` Pod를 띄우고 `sleep 3600` 상태로 유지해 보라.
2. `kubectl exec`로 들어가서 `nslookup kubernetes.default`가 되는지 확인하라.

## 초보자가 여기서 헷갈리는 포인트

- `kubectl run`은 빠른 실습에는 좋지만 실무 배포는 보통 YAML과 `apply`를 더 많이 쓴다.
- Pod 안에 들어갔다고 VM 안에 들어간 것은 아니다. 컨테이너 공간에 들어간 것이다.
- Pod를 직접 만들면 지웠을 때 자동 복구되지 않는다.

---

# 4. Deployment로 원하는 상태 유지하기

## 핵심 개념

Deployment는 "Pod를 몇 개 유지할 것인지", "이미지를 어떻게 업데이트할 것인지"를 선언하는 오브젝트다. 실제로는 Deployment가 ReplicaSet을 만들고, ReplicaSet이 Pod를 유지한다.

## 실습 4-1. YAML로 Deployment 만들기

다음 파일을 `deploy-nginx.yaml`로 저장:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: nginx-deploy
spec:
  replicas: 2
  selector:
    matchLabels:
      app: nginx
  template:
    metadata:
      labels:
        app: nginx
    spec:
      containers:
      - name: nginx
        image: nginx:1.27
        ports:
        - containerPort: 80
```

적용:

```bash
kubectl apply -f deploy-nginx.yaml
kubectl get deployments
kubectl get replicasets
kubectl get pods -l app=nginx -o wide
```

명령 해석:

- `kubectl apply -f deploy-nginx.yaml`: YAML 기준으로 Deployment를 생성 또는 갱신한다.
- `kubectl get deployments`: Deployment 목록을 본다.
- `kubectl get replicasets`: Deployment가 만든 ReplicaSet을 본다.
- `kubectl get pods -l app=nginx -o wide`: `app=nginx` 라벨을 가진 Pod만 본다.

관찰 포인트:

- Deployment 아래에 ReplicaSet이 생긴다.
- ReplicaSet 아래에 Pod 2개가 생긴다.
- Pod 이름 뒤 랜덤 문자열은 ReplicaSet과 연관되어 있다.

## 실습 4-2. Pod 강제 삭제 후 복구 보기

```bash
kubectl delete pod -l app=nginx
kubectl get pods -l app=nginx -w
```

명령 해석:

- `kubectl delete pod -l app=nginx`: 라벨 조건에 맞는 Pod를 삭제한다.
- `kubectl get pods ... -w`: 상태 변화를 실시간으로 본다.

배워야 하는 점:

- Pod는 죽어도 Deployment가 다시 만든다.
- Kubernetes 학습의 핵심은 "개별 컨테이너"가 아니라 "컨트롤러가 상태를 복구하는 방식"을 보는 것이다.

## 실습 4-3. 스케일 아웃과 롤링 업데이트

```bash
kubectl scale deployment nginx-deploy --replicas=4
kubectl set image deployment/nginx-deploy nginx=nginx:1.26
kubectl rollout status deployment/nginx-deploy
kubectl rollout history deployment/nginx-deploy
```

롤백:

```bash
kubectl rollout undo deployment/nginx-deploy
```

명령 해석:

- `kubectl scale ...`: 원하는 Pod 개수를 바꾼다.
- `kubectl set image ...`: 이미지 버전을 바꾼다.
- `kubectl rollout status ...`: 업데이트 진행 상태를 본다.
- `kubectl rollout history ...`: 변경 이력을 본다.
- `kubectl rollout undo ...`: 이전 버전으로 롤백한다.

## 실무 연결

실무에서는 SSH로 들어가 프로세스를 교체하지 않는다. 이미지 버전을 바꾸고 롤아웃 상태를 본다. 문제가 생기면 롤백한다.

## 연습 문제

1. replicas를 1, 3, 5로 바꾸며 Pod 수가 어떻게 바뀌는지 보라.
2. 존재하지 않는 이미지 태그로 업데이트해 보고 어떤 장애가 나는지 확인하라.

## 초보자가 여기서 헷갈리는 포인트

- Deployment가 직접 Pod를 만드는 것처럼 보이지만 실제 중간에 ReplicaSet이 있다.
- Pod 하나를 지웠는데 다시 생기는 이유는 Deployment가 원하는 상태를 유지하기 때문이다.
- `apply`와 `set image`는 둘 다 상태를 바꾸지만, 학습 초기에는 YAML 중심으로 생각하는 편이 좋다.

---

# 5. Service로 네트워크 연결하기

## 핵심 개념

Pod IP는 바뀔 수 있다. 그래서 Pod에 직접 붙는 대신 Service를 사용한다. Service는 라벨 셀렉터를 통해 Pod 집합을 가리킨다.

핵심 타입:

- ClusterIP: 클러스터 내부 접근
- NodePort: 노드 포트를 통해 외부 접근
- LoadBalancer: 클라우드 환경 외부 로드밸런서 연동

## 실습 5-1. ClusterIP Service 만들기

```bash
kubectl expose deployment nginx-deploy --name=nginx-svc --port=80 --target-port=80
kubectl get svc
kubectl describe svc nginx-svc
```

명령 해석:

- `kubectl expose deployment ...`: Deployment를 대상으로 Service를 빠르게 만든다.
- `kubectl get svc`: Service 목록을 본다.
- `kubectl describe svc nginx-svc`: Service 상세와 selector, endpoints를 본다.

테스트용 Pod 실행:

```bash
kubectl run curlpod --image=curlimages/curl:8.7.1 -it --rm -- sh
```

명령 해석:

- `kubectl run curlpod ...`: 테스트용 임시 Pod를 띄워 셸에 들어간다.

Pod 내부에서:

```sh
curl http://nginx-svc
exit
```

관찰 포인트:

- Service는 고정된 이름과 IP를 가진다.
- 실제 트래픽은 뒤의 여러 Pod로 분산된다.

## 실습 5-2. NodePort로 외부 접근

```bash
kubectl expose deployment nginx-deploy --name=nginx-nodeport --type=NodePort --port=80 --target-port=80
kubectl get svc nginx-nodeport
```

명령 해석:

- `--type=NodePort`: 노드 포트를 통해 외부 접근 가능한 Service를 만든다.

노드 IP 확인:

```bash
ip addr
```

브라우저 또는 `curl` 테스트:

```bash
curl http://<VM_IP>:<NODEPORT>
```

## 연습 문제

1. `kubectl get endpoints` 또는 `kubectl get endpointslices`로 Service 뒤에 연결된 Pod를 확인하라.
2. Deployment replicas를 늘리고 트래픽 대상이 어떻게 늘어나는지 다시 보라.

## 초보자가 여기서 헷갈리는 포인트

- Service는 컨테이너를 실행하지 않는다. 이미 떠 있는 Pod 집합을 가리키는 안정된 입구다.
- Service IP는 고정처럼 보이지만 실제 앱은 뒤쪽 Pod들로 연결된다.
- `selector`가 맞지 않으면 Service는 존재해도 실제 연결 대상이 없을 수 있다.

---

# 6. Ingress로 외부 진입점 만들기

## 핵심 개념

Ingress는 HTTP 요청을 어떤 Service로 보낼지 정의한다. URL 경로 기반 라우팅, 호스트 기반 라우팅을 다룰 수 있다. 학습에서는 "외부 요청이 Service로 들어가기 전 규칙 계층"이라고 이해하면 된다.

`k3s`는 기본적으로 Traefik Ingress Controller를 포함하는 경우가 많다. 먼저 확인:

```bash
kubectl get pods -A | grep -i traefik
```

명령 해석:

- Ingress를 처리하는 컨트롤러가 실제로 떠 있는지 확인한다.

## 실습 6-1. Ingress 만들기

다음 파일을 `ingress-nginx.yaml`로 저장:

```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: nginx-ing
spec:
  rules:
  - host: nginx.local
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: nginx-svc
            port:
              number: 80
```

적용:

```bash
kubectl apply -f ingress-nginx.yaml
kubectl get ingress
kubectl describe ingress nginx-ing
```

명령 해석:

- `kubectl get ingress`: Ingress 목록을 본다.
- `kubectl describe ingress ...`: 어떤 host/path가 어느 Service로 가는지 본다.

호스트 파일을 수정할 수 있다면 테스트:

```text
<VM_IP> nginx.local
```

그 후:

```bash
curl -H "Host: nginx.local" http://<VM_IP>/
```

## 실무 연결

실무에서는 여러 앱을 하나의 진입점 뒤에 두고 경로나 도메인에 따라 나눈다. Ingress는 그 관문의 시작점이다.

## 연습 문제

1. `/app` 경로를 다른 Service로 보내는 규칙을 추가해 보라.
2. `describe ingress`의 이벤트를 읽고 어떤 컨트롤러가 반응하는지 확인하라.

## 초보자가 여기서 헷갈리는 포인트

- Ingress 자체가 트래픽을 처리하는 프로그램은 아니다. 실제 처리는 Ingress Controller가 한다.
- Ingress는 Service 앞단 규칙이고, Service는 Pod 앞단 입구다.
- 브라우저 접근이 안 되면 Ingress, Service, Pod 중 어디가 문제인지 나눠서 봐야 한다.

---

# 7. ConfigMap과 Secret

## 핵심 개념

이미지와 설정을 분리해야 운영이 쉬워진다.

- ConfigMap: 일반 설정
- Secret: 비밀번호, 토큰 같은 민감 정보

둘 다 환경 변수 또는 파일 형태로 주입할 수 있다.

## 실습 7-1. ConfigMap 만들기

```bash
kubectl create configmap app-config --from-literal=APP_MODE=dev --from-literal=LOG_LEVEL=debug
kubectl get configmap app-config -o yaml
```

명령 해석:

- `kubectl create configmap ...`: 키-값 형태 설정을 저장한다.
- `kubectl get configmap ... -o yaml`: 실제 저장된 구조를 YAML로 본다.

ConfigMap을 사용하는 Pod:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: env-demo
spec:
  containers:
  - name: env-demo
    image: busybox:1.36
    command: ["sh", "-c", "env | sort && sleep 3600"]
    envFrom:
    - configMapRef:
        name: app-config
```

적용 후 확인:

```bash
kubectl apply -f env-demo.yaml
kubectl logs env-demo
```

명령 해석:

- `kubectl logs env-demo`: Pod 시작 시 출력된 환경 변수를 로그로 확인한다.

## 실습 7-2. Secret 만들기

```bash
kubectl create secret generic app-secret --from-literal=DB_PASSWORD='pass1234'
kubectl get secret app-secret
kubectl get secret app-secret -o yaml
```

명령 해석:

- `kubectl create secret generic ...`: 일반 key-value 형태 Secret을 만든다.
- `kubectl get secret ... -o yaml`: 저장 형식을 확인한다.

주의:

- YAML에 base64로 보이는 값은 암호화가 아니라 인코딩이다.
- 민감 정보 관리 체계는 운영 환경에서 더 엄격해야 한다.

## 연습 문제

1. Secret을 환경 변수로 주입한 Pod를 직접 만들어 보라.
2. ConfigMap 값을 바꾼 뒤 기존 Pod에 자동 반영되는지 확인하라.

## 초보자가 여기서 헷갈리는 포인트

- ConfigMap과 Secret은 둘 다 설정 주입 도구다. 차이는 민감도와 관리 방식이다.
- Secret 값이 base64로 보인다고 안전한 암호화라고 생각하면 안 된다.
- 애플리케이션이 ConfigMap 변경을 자동 반영하는지는 주입 방식과 앱 동작에 따라 다르다.

---

# 8. Volume과 PersistentVolume

## 핵심 개념

컨테이너 파일시스템은 휘발성이다. Pod가 사라지면 내부 데이터도 함께 사라질 수 있다. 지속 저장이 필요하면 Volume 계층을 이해해야 한다.

학습 초반에는 다음 순서로 보면 좋다.

- `emptyDir`: Pod 생명주기 동안만 유지
- PVC: 스토리지 요청
- PV: 실제 저장소 자원

## 실습 8-1. emptyDir 체험

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: volume-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "echo hello > /data/message.txt && sleep 3600"]
    volumeMounts:
    - name: cache-volume
      mountPath: /data
  volumes:
  - name: cache-volume
    emptyDir: {}
```

적용 후 확인:

```bash
kubectl apply -f volume-demo.yaml
kubectl exec -it volume-demo -- cat /data/message.txt
kubectl delete pod volume-demo
```

명령 해석:

- `kubectl exec ... -- cat /data/message.txt`: Pod 내부 파일 내용을 직접 확인한다.

배워야 하는 점:

- Pod가 사라지면 `emptyDir` 데이터도 사라진다.

## 실습 8-2. PVC 확인

```bash
kubectl get storageclass
```

명령 해석:

- 현재 사용 가능한 동적 스토리지 클래스 목록을 본다.

`k3s` 환경에서는 기본 local-path provisioner가 있을 수 있다. PVC 생성:

```yaml
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: data-pvc
spec:
  accessModes:
  - ReadWriteOnce
  resources:
    requests:
      storage: 1Gi
```

적용:

```bash
kubectl apply -f pvc.yaml
kubectl get pvc
kubectl describe pvc data-pvc
```

명령 해석:

- `kubectl get pvc`: PersistentVolumeClaim 상태를 본다.
- `kubectl describe pvc ...`: 어떤 PV와 연결됐는지 확인한다.

## 실무 연결

상태 저장 애플리케이션은 무조건 Volume 계층을 고려해야 한다. "컨테이너는 지워져도 된다"와 "데이터는 지워지면 안 된다"를 분리해서 생각해야 한다.

## 연습 문제

1. PVC를 마운트한 Pod를 만들어 파일을 쓰고 다시 재시작해 데이터가 유지되는지 확인하라.
2. `kubectl get pv,pvc` 결과를 읽고 둘의 관계를 정리하라.

## 초보자가 여기서 헷갈리는 포인트

- Volume은 종류가 여러 개다. 처음에는 `emptyDir`와 PVC 차이만 확실히 잡아도 충분하다.
- PVC는 "저장소를 요청하는 것"이고 PV는 "실제 저장소 자원"이다.
- Pod는 지워져도 데이터는 남길 수 있다는 점이 중요하다.

---

# 9. Job과 CronJob

## 핵심 개념

모든 워크로드가 계속 떠 있어야 하는 것은 아니다.

- Deployment: 계속 떠 있어야 하는 앱
- Job: 한 번 실행하고 끝나는 작업
- CronJob: 주기적으로 실행하는 작업

## 실습 9-1. Job 만들기

```yaml
apiVersion: batch/v1
kind: Job
metadata:
  name: hello-job
spec:
  template:
    spec:
      containers:
      - name: hello
        image: busybox:1.36
        command: ["sh", "-c", "date; echo hello from job"]
      restartPolicy: Never
  backoffLimit: 2
```

적용:

```bash
kubectl apply -f job.yaml
kubectl get jobs
kubectl get pods
kubectl logs job/hello-job
```

명령 해석:

- `kubectl get jobs`: Job 상태를 본다.
- `kubectl logs job/hello-job`: Job이 만든 Pod 로그를 Job 이름 기준으로 본다.

## 실습 9-2. CronJob 만들기

```yaml
apiVersion: batch/v1
kind: CronJob
metadata:
  name: hello-cron
spec:
  schedule: "*/2 * * * *"
  jobTemplate:
    spec:
      template:
        spec:
          containers:
          - name: hello
            image: busybox:1.36
            command: ["sh", "-c", "date; echo cron run"]
          restartPolicy: Never
```

확인:

```bash
kubectl apply -f cronjob.yaml
kubectl get cronjobs
kubectl get jobs -w
```

명령 해석:

- `kubectl get cronjobs`: 주기 작업 정의를 본다.
- `kubectl get jobs -w`: 시간이 지나며 Job이 생성되는 것을 실시간으로 본다.

## 연습 문제

1. 스케줄을 1분마다 바꿔 보고 Job이 누적 생성되는지 보라.
2. 완료된 Job Pod 로그를 다시 읽어 보라.

## 초보자가 여기서 헷갈리는 포인트

- Deployment는 계속 떠 있어야 하는 작업이고 Job은 끝나는 작업이다.
- CronJob은 스케줄러고, 실제 한 번 실행 단위는 Job이다.
- Job이 끝났다고 실패한 것이 아니다. 완료가 정상일 수 있다.

---

# 10. 리소스 제한과 스케줄링 감각

## 핵심 개념

쿠버네티스는 단순 실행기가 아니다. CPU와 메모리 요청량을 보고 스케줄링한다.

- requests: 최소 필요 자원
- limits: 최대 사용 한도

초반에는 "왜 Pod가 안 뜨는지"를 자원 관점으로 보는 습관이 중요하다.

## 실습 10-1. requests/limits 주기

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: resource-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: "250m"
        memory: "128Mi"
      limits:
        cpu: "500m"
        memory: "256Mi"
```

적용:

```bash
kubectl apply -f resource-demo.yaml
kubectl describe pod resource-demo
```

명령 해석:

- `kubectl describe pod ...`: 자원 요청량과 제한값, 스케줄링 결과를 함께 확인한다.

## 실습 10-2. 과도한 자원 요청으로 Pending 만들기

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: too-big
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "sleep 3600"]
    resources:
      requests:
        cpu: "16"
        memory: "32Gi"
```

적용 후:

```bash
kubectl apply -f too-big.yaml
kubectl get pod too-big
kubectl describe pod too-big
```

명령 해석:

- `kubectl get pod too-big`: 현재 상태가 `Pending`인지 확인한다.
- `kubectl describe pod too-big`: 왜 스케줄링되지 않는지 이벤트를 본다.

관찰 포인트:

- `Pending` 상태가 된다.
- Events에 왜 스케줄링되지 못했는지 이유가 나온다.

## 실무 연결

운영에서는 "애플리케이션 오류"와 "스케줄링 실패"를 구분해야 한다. Pod가 안 뜬다고 다 앱 문제는 아니다.

## 연습 문제

1. `too-big` Pod의 요청량을 줄이면서 어느 시점에 스케줄되는지 보라.
2. 현재 노드 allocatable 자원을 `kubectl describe node`로 확인하라.

## 초보자가 여기서 헷갈리는 포인트

- requests와 limits는 다르다. 스케줄링에는 requests가 더 직접적으로 영향을 준다.
- Pod가 안 뜨는 이유가 앱 에러가 아니라 노드 자원 부족일 수 있다.
- `Pending`은 아직 실행도 못 한 상태다.

---

# 11. 장애 분석 루틴

## 핵심 개념

초보 단계에서 가장 중요한 루틴은 다음 다섯 가지다.

1. `kubectl get`
2. `kubectl describe`
3. `kubectl logs`
4. `kubectl exec`
5. `kubectl get events --sort-by=.lastTimestamp`

이 다섯 가지로 대부분의 기본 문제를 추적할 수 있다.

## 실습 11-1. 잘못된 이미지 태그

```bash
kubectl set image deployment/nginx-deploy nginx=nginx:not-exist
kubectl get pods
kubectl describe pod <문제가-있는-pod-이름>
```

명령 해석:

- 일부러 잘못된 이미지로 바꿔 장애를 만든다.
- `describe`에서 이벤트와 상태 이유를 읽는다.

확인 포인트:

- `ImagePullBackOff` 또는 `ErrImagePull`
- Events에 이미지 pull 실패 이유 표시

복구:

```bash
kubectl set image deployment/nginx-deploy nginx=nginx:1.27
kubectl rollout status deployment/nginx-deploy
```

## 실습 11-2. 앱 프로세스 종료

다음 Pod 실행:

```yaml
apiVersion: v1
kind: Pod
metadata:
  name: crash-demo
spec:
  containers:
  - name: app
    image: busybox:1.36
    command: ["sh", "-c", "echo start; sleep 5; exit 1"]
```

적용 후:

```bash
kubectl apply -f crash-demo.yaml
kubectl get pod crash-demo -w
kubectl describe pod crash-demo
kubectl logs crash-demo --previous
```

명령 해석:

- `kubectl logs ... --previous`: 직전 실패 컨테이너 로그를 본다.

배워야 하는 점:

- `CrashLoopBackOff`는 이미지 문제와 다르다.
- 컨테이너가 떠서 실행되다가 죽는 문제다.

## 실습 11-3. 서비스 연결 확인

```bash
kubectl get svc
kubectl get endpoints
kubectl exec -it curlpod -- sh
curl http://nginx-svc
exit
```

명령 해석:

- `kubectl get endpoints`: Service 뒤에 실제 연결된 Pod 대상이 있는지 본다.
- `kubectl exec ...`: 클러스터 내부 관점에서 네트워크를 테스트한다.

문제가 생기면 확인 순서:

1. Pod가 뜨는가
2. Pod 라벨이 맞는가
3. Service selector가 맞는가
4. endpoints가 생겼는가
5. Pod 내부 포트가 실제로 열렸는가

## 실무 체크리스트

- 상태 확인: `kubectl get pods -A`
- 상세 확인: `kubectl describe`
- 로그 확인: `kubectl logs`
- 이벤트 확인: `kubectl get events -A --sort-by=.lastTimestamp`
- 서비스 연결 확인: `kubectl get svc,endpoints`
- 노드 상태 확인: `kubectl get nodes` 및 `kubectl describe node`

## 연습 문제

1. Service selector를 일부러 틀리게 만든 뒤 endpoints가 비는지 보라.
2. CrashLoopBackOff와 ImagePullBackOff의 차이를 자신의 말로 정리하라.

## 초보자가 여기서 헷갈리는 포인트

- `ImagePullBackOff`는 이미지 자체를 가져오지 못한 상태다.
- `CrashLoopBackOff`는 이미지는 받았지만 실행 후 계속 죽는 상태다.
- 장애 분석은 항상 "생성 실패인지", "실행 실패인지", "연결 실패인지"를 먼저 구분하는 것이 핵심이다.

---

# 12. 미니 프로젝트

## 목표

간단한 웹 애플리케이션을 Kubernetes에 배포하고 외부에서 접속 가능한 상태까지 만든다.

구성 목표:

- Deployment 2 replicas
- Service 1개
- ConfigMap 1개
- Ingress 1개

## 실습 시나리오

1. 간단한 Node.js 또는 Nginx 기반 앱 이미지를 준비한다.
2. 설정값은 ConfigMap으로 분리한다.
3. Deployment로 2개 Pod를 유지한다.
4. Service로 내부 접근을 고정한다.
5. Ingress로 외부 접근을 연다.
6. 이미지 버전을 바꾸고 롤링 업데이트를 수행한다.
7. 일부러 장애를 내고 복구 루틴을 반복한다.

초보자 관점에서 이 미니 프로젝트의 목표는 앱을 멋지게 만드는 것이 아니라, 다음 연결을 스스로 설명할 수 있게 되는 것이다.

- ConfigMap은 왜 필요한가
- Deployment는 왜 Pod보다 상위인가
- Service는 왜 필요한가
- Ingress는 어디에 붙는가
- 장애가 나면 어떤 순서로 볼 것인가

## 권장 산출물

- `namespace.yaml`
- `configmap.yaml`
- `deployment.yaml`
- `service.yaml`
- `ingress.yaml`

## 최종 점검 질문

1. Pod를 지워도 서비스가 유지되는 이유는 무엇인가
2. Service가 Pod IP 변경 문제를 어떻게 가리는가
3. Deployment와 Pod의 차이는 무엇인가
4. 설정과 이미지를 왜 분리해야 하는가
5. 장애가 났을 때 가장 먼저 볼 명령은 무엇인가

## 초보자가 여기서 헷갈리는 포인트

- "배포했다"는 말이 이미지 업로드인지, Deployment 생성인지, Service 연결까지 포함인지 섞여 쓰일 수 있다. 스스로 범위를 분리해서 생각해야 한다.
- 외부 접속이 안 되면 무조건 Ingress만 볼 것이 아니라 Pod, Service, Ingress 순으로 끊어서 확인해야 한다.
- YAML 여러 개가 생기면 복잡해 보이지만, 사실은 역할을 분리한 것뿐이다.

---

# 학습 순서 제안

가장 좋은 순서는 다음과 같다.

1. 1장과 2장으로 Kubernetes 관점을 잡는다.
2. 3장과 4장으로 Pod와 Deployment 차이를 확실히 익힌다.
3. 5장과 6장으로 네트워크 흐름을 본다.
4. 7장과 8장으로 운영에 필요한 설정과 저장소를 익힌다.
5. 9장, 10장, 11장으로 배치 작업, 자원, 장애 분석을 익힌다.
6. 12장 미니 프로젝트로 직접 묶어 본다.

## 다음 단계

이 문서를 끝낸 뒤에는 다음 순서로 확장하면 좋다.

- Helm chart 사용
- Namespace 분리와 RBAC
- HPA와 autoscaling
- probes: liveness, readiness, startup
- StatefulSet
- kubeadm 기반 클러스터 구조 학습
- CNI, CoreDNS, Ingress Controller 내부 구조
- 모니터링: metrics-server, Prometheus, Grafana

## 마지막 조언

쿠버네티스는 처음에 복잡해 보이지만, 실제로는 "원하는 상태를 선언하고 현재 상태와의 차이를 줄이는 시스템"이라는 한 문장으로 정리된다. 학습 초반에는 오브젝트 이름을 많이 외우려 하지 말고 아래 흐름만 계속 반복해서 보라.

- 리소스를 만든다.
- 상태를 본다.
- 이벤트를 읽는다.
- 로그를 본다.
- YAML을 수정한다.
- 다시 적용한다.

이 반복이 익숙해지면 그 다음부터 Kubernetes가 훨씬 단순하게 보이기 시작한다.

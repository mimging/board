# 클라우드 네이티브 게시판 (기말 프로젝트)

게시판 CRUD + CI/CD(GitHub Actions + ArgoCD) 구성.

## 아키텍처

```
[git push main] → GitHub Actions ─ build & push ─→ Docker Hub
                        │                              │ pull
                        └ k8s/*.yaml 이미지 태그 커밋    ▼
                                   │           ┌── K8s (ns: board) ──────────────┐
                        ArgoCD ◀── 감시(k8s/)   │ Ingress(nginx)                  │
                          └─ auto sync ───────▶ │  /    → frontend Svc → FE x2    │
                                               │  /api → backend Svc  → BE x2    │
                                               │            └→ mysql Svc → MySQL │
                                               │               (StatefulSet+PV)  │
                                               └─────────────────────────────────┘
```

| 구성 | 기술 | 포트 |
|---|---|---|
| frontend | nginx + HTML/JS | 80 |
| backend | Spring Boot 3 (Java 17), JPA | 8080 |
| DB | MySQL 8 | 3306 |

API: `GET/POST /api/posts`, `GET/PUT/DELETE /api/posts/{id}`, `GET /api/health`

## 폴더 구조

```
backend/   Spring Boot + Dockerfile(멀티스테이지)
frontend/  index.html, app.js + Dockerfile(nginx)
k8s/       ArgoCD가 감시하는 매니페스트 (mysql, backend, frontend, ingress)
.github/workflows/ci.yml
```

---

## 실행 순서

> `호스트$` = myserver01(마스터) PuTTY 창. 프롬프트가 `사용자@myserver01:~$` 모양.

### 1. GitHub / Docker Hub 준비 (브라우저)
1. GitHub에 **public** 레포 생성 (예: `cloudnative-board`) 후 이 폴더 전체 push
2. Docker Hub → Account Settings → Personal access tokens → **Read & Write** 토큰 생성
3. GitHub 레포 → Settings → Secrets and variables → Actions → New repository secret
   - `DOCKERHUB_USERNAME` = Docker Hub ID
   - `DOCKERHUB_TOKEN` = 2번 토큰
4. GitHub 레포 → Settings → Actions → General → Workflow permissions → **Read and write permissions** 저장

### 2. 클러스터 준비 (호스트$)
```bash
kubectl get nodes                 # 워커 노드 이름 확인 → k8s/mysql.yaml의 myserver02와 다르면 수정
kubectl create namespace board
kubectl create secret generic mysql-secret -n board \
  --from-literal=root-password=root1234 \
  --from-literal=username=board \
  --from-literal=password=board1234
```
- 비밀번호는 Git에 올리지 않기 위해 Secret을 직접 생성

### 3. CI 실행
- `backend/` 또는 `frontend/` 수정 후 main에 push → Actions 탭에서 초록 체크 확인
- Docker Hub에 `board-backend`, `board-frontend` 이미지 생성 확인
- 레포에 `ci: update image tag to xxxxxxx [skip ci]` 커밋이 생겼는지 확인

### 4. ArgoCD 연결 (Wk11 방식)
- Settings → Repositories → CONNECT REPO → VIA HTTPS / git / default / 레포 URL
- Applications → NEW APP

| 필드 | 값 |
|---|---|
| Application Name | `board` |
| Project Name | `default` |
| SYNC POLICY | **Automatic** (PRUNE RESOURCES, SELF HEAL 체크) |
| Repository URL | 레포 URL |
| Revision | `HEAD` |
| Path | **`k8s`** |
| Cluster URL | `https://kubernetes.default.svc` |
| Namespace | `board` |

### 5. 확인 (호스트$)
```bash
kubectl get all -n board          # 파드 전부 Running/READY 확인 (backend는 기동에 30초 정도)
kubectl get pv,pvc -n board       # PVC가 Bound인지
kubectl get ingress -n board      # ADDRESS 확인
```
브라우저: Ingress 컨트롤러 IP로 VirtualBox 포트포워딩해 둔 주소로 접속 (수업과 동일).

DB 직접 확인:
```bash
kubectl exec -it mysql-0 -n board -- mysql -uboard -pboard1234 board -e "SELECT * FROM post;"
```

---

## 시연 순서 (5분)
1. 브라우저에서 글 작성 → 수정 → 삭제
2. `kubectl get all -n board`, `kubectl get pv,pvc -n board`, 위 SELECT로 DB 확인
3. `frontend/app.js`의 `APP_VERSION`을 `"v2"`로 바꿔 push
   → Actions 성공 → 태그 커밋 → ArgoCD **REFRESH** → 새 파드로 교체 → 화면 하단 `v2`
4. ArgoCD 리소스 트리 보여주기

## 제한사항 (보고서용)
- 로컬 VM 클러스터라 클라우드 LB 대신 MetalLB + 포트포워딩 사용
- DB Secret은 GitOps 밖에서 수동 생성 (Sealed Secrets 미적용)
- MySQL 단일 레플리카 + hostPath PV → 해당 노드 장애 시 DB 사용 불가
- ArgoCD 폴링 주기(약 3분)로 반영 지연 (Webhook 미설정)
- 앱 코드와 매니페스트를 한 레포에서 관리, Actions가 main에 직접 커밋
- 모니터링·서버리스 미구현

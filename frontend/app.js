// 시연 때 이 값을 바꿔 push → CI/CD로 화면 반영 확인
const APP_VERSION = "v1.0";

// 같은 Ingress 아래에서 서비스되므로 상대경로로 호출 (CORS 불필요)
const API = "/api/posts";

const $ = (id) => document.getElementById(id);
$("version").textContent = APP_VERSION;

async function loadPosts() {
  const res = await fetch(API);
  const posts = await res.json();
  const list = $("list");
  list.innerHTML = "";
  if (posts.length === 0) {
    list.innerHTML = "<p class='meta'>게시글이 없습니다.</p>";
    return;
  }
  for (const p of posts) {
    const div = document.createElement("div");
    div.className = "post";
    div.innerHTML = `
      <h3></h3>
      <div class="meta"></div>
      <p></p>
      <button data-act="edit">수정</button>
      <button data-act="delete">삭제</button>`;
    div.querySelector("h3").textContent = `#${p.id} ${p.title}`;
    div.querySelector(".meta").textContent =
      `${p.author} · ${p.createdAt.replace("T", " ").slice(0, 16)}`;
    div.querySelector("p").textContent = p.content;
    div.querySelector("[data-act=edit]").onclick = () => startEdit(p);
    div.querySelector("[data-act=delete]").onclick = () => removePost(p.id);
    list.appendChild(div);
  }
}

function startEdit(p) {
  $("post-id").value = p.id;
  $("title").value = p.title;
  $("author").value = p.author;
  $("content").value = p.content;
  $("submit-btn").textContent = "수정 완료";
  $("cancel-btn").hidden = false;
  window.scrollTo(0, 0);
}

function resetForm() {
  $("post-form").reset();
  $("post-id").value = "";
  $("submit-btn").textContent = "작성";
  $("cancel-btn").hidden = true;
}

async function removePost(id) {
  if (!confirm(`#${id} 글을 삭제할까요?`)) return;
  await fetch(`${API}/${id}`, { method: "DELETE" });
  loadPosts();
}

$("post-form").onsubmit = async (e) => {
  e.preventDefault();
  const id = $("post-id").value;
  const body = JSON.stringify({
    title: $("title").value,
    author: $("author").value,
    content: $("content").value,
  });
  await fetch(id ? `${API}/${id}` : API, {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
  resetForm();
  loadPosts();
};

$("cancel-btn").onclick = resetForm;

loadPosts();

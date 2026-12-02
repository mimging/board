package com.example.board;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class PostController {

    private final PostRepository repo;

    public PostController(PostRepository repo) {
        this.repo = repo;
    }

    // 헬스체크 (k8s probe용)
    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "UP");
    }

    // 목록 조회
    @GetMapping("/posts")
    public List<Post> list() {
        return repo.findAllByOrderByIdDesc();
    }

    // 단건 조회
    @GetMapping("/posts/{id}")
    public Post get(@PathVariable Long id) {
        return find(id);
    }

    // 작성
    @PostMapping("/posts")
    @ResponseStatus(HttpStatus.CREATED)
    public Post create(@RequestBody PostRequest req) {
        Post p = new Post();
        apply(p, req);
        return repo.save(p);
    }

    // 수정
    @PutMapping("/posts/{id}")
    public Post update(@PathVariable Long id, @RequestBody PostRequest req) {
        Post p = find(id);
        apply(p, req);
        return repo.save(p);
    }

    // 삭제
    @DeleteMapping("/posts/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        repo.delete(find(id));
        return ResponseEntity.noContent().build();
    }

    private Post find(Long id) {
        return repo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "post not found"));
    }

    private void apply(Post p, PostRequest req) {
        if (isBlank(req.title()) || isBlank(req.content()) || isBlank(req.author())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "title, content, author required");
        }
        p.setTitle(req.title());
        p.setContent(req.content());
        p.setAuthor(req.author());
    }

    private boolean isBlank(String s) {
        return s == null || s.isBlank();
    }

    public record PostRequest(String title, String content, String author) {}
}


"use strict";

// 프로젝트별 상세 내용
const projects = {
  iam: {
    title: "Linux·Windows 통합 IAM 및 접근제어",
    intro: "교육과정에서 수행한 3인 팀 프로젝트입니다. 역할을 나누어 진행했습니다.",
    detail: [
      "FreeIPA 기반 HBAC 정책과 sudo 명령어 허용 범위를 구성하고 검증했습니다.",
      "계정·그룹·호스트별 SSH 접근 조건과 SSSD·Kerberos 연동을 학습했습니다.",
      "AD DS 통합은 팀 전체 프로젝트의 범위이며, 개인 단독 성과와 구분합니다."
    ],
    proof: "근거: HBAC 테스트, sudo 권한 확인 및 정책 설정 기록"
  },

  dns: {
    title: "DNS·SSH·방화벽 네트워크 실습",
    intro: "가상 시스템을 네트워크로 연결하고 접근제어를 실습했습니다.",
    detail: [
      "DNS 설정 오류를 경험하면서 원인을 확인하고 해결하는 과정을 학습했습니다.",
      "SSH 접속과 firewalld rich rule을 실습했습니다.",
      "TCP/IP와 서브넷 마스크에 대한 이해를 확장했습니다."
    ],
    proof: "근거: DNS 조회, SSH 접속, 방화벽 설정 결과"
  },

  mysql: {
    title: "MySQL 학습과 데이터베이스 실습",
    intro: "전공에서 배운 데이터베이스 내용을 복습하고 확장했습니다.",
    detail: [
      "DDL·DML·DCL과 JOIN을 다시 학습했습니다.",
      "테이블 생성, 데이터 조회, 사용자 권한 설정을 실습했습니다.",
      "트랜잭션과 데이터베이스의 동작 원리를 학습하고 있습니다."
    ],
    proof: "근거: SQL 실습 및 데이터베이스 조회 결과"
  },

  docker: {
    title: "Docker 컨테이너 실습",
    intro: "RHEL 환경에서 Docker와 컨테이너 운영을 학습했습니다.",
    detail: [
      "Docker Compose로 DVWA와 데이터베이스 실습 환경을 구성했습니다.",
      "로컬 바인딩과 SSH 터널을 이용한 접근 방식을 실습했습니다.",
      "컨테이너 네트워크와 서비스 운영 방법을 학습했습니다."
    ],
    proof: "근거: Docker Compose 구성 및 컨테이너 실행 결과"
  }
};

// HTML의 프로젝트 상세보기 팝업 선택
const dialog = document.querySelector("#project-dialog");
const closeButton = dialog?.querySelector(".dialog-close");

let lastTrigger = null;

// 프로젝트 버튼 이벤트
document.querySelectorAll("[data-project]").forEach(button => {
  button.addEventListener("click", () => {
    const item = projects[button.dataset.project];

    if (!item || !dialog) return;

    lastTrigger = button;

    document.querySelector("#dialog-title").textContent = item.title;

    const panel = document.querySelector("#dialog-content");
    panel.replaceChildren();

    const intro = document.createElement("p");
    intro.textContent = item.intro;
    panel.append(intro);

    const label = document.createElement("h3");
    label.textContent = "상황 · 행동 · 배운 점";
    panel.append(label);

    const list = document.createElement("ul");

    item.detail.forEach(detail => {
      const li = document.createElement("li");
      li.textContent = detail;
      list.append(li);
    });

    panel.append(list);

    const proof = document.createElement("p");
    proof.className = "notice";
    proof.textContent = item.proof;
    panel.append(proof);

    dialog.showModal();
    closeButton?.focus();
  });
});

// 닫기 버튼
closeButton?.addEventListener("click", () => {
  dialog.close();
});

// 팝업 바깥쪽 클릭 시 닫기
dialog?.addEventListener("click", event => {
  if (event.target === dialog) {
    dialog.close();
  }
});

// 팝업을 닫으면 이전 버튼으로 포커스 복귀
dialog?.addEventListener("close", () => {
  lastTrigger?.focus();
});

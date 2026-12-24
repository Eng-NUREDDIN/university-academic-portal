import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  template: `
    <section class="intro"><h1>بوابة الطالب</h1><p>مكان واحد لمتابعة السجل الأكاديمي، والمقررات، والطلبات الجامعية.</p></section>
    <div class="grid">
      <a class="card" routerLink="/requests"><h2>طلباتي</h2><p>متابعة القيد والوثائق والاعتراضات من سجل الطلبات.</p></a>
      <a class="card" routerLink="/courses"><h2>المقررات</h2><p>متابعة المقررات والشُّعب والجداول الدراسية.</p></a>
    </div>
  `,
})
export class HomePage {}

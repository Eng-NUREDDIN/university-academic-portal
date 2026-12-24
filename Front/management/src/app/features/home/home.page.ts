import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  imports: [RouterLink],
  template: `
    <section class="intro"><h1>إدارة الكلية</h1><p>واجهة عمل لشؤون الطلاب والهيئة التدريسية والإدارة الأكاديمية.</p></section>
    <div class="grid">
      <a class="card" routerLink="/review"><h2>مراجعة الطلبات</h2><p>مساحة العمل المخصصة لمراجعة الطلبات والأصول.</p></a>
      <a class="card" routerLink="/academic"><h2>الشؤون الأكاديمية</h2><p>مساحة إدارة المقررات والنتائج والجداول حسب الصلاحية.</p></a>
    </div>
  `,
})
export class HomePage {}
